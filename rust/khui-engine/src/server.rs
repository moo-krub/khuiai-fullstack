use std::io::{Read, Write};
use std::net::{TcpListener, TcpStream};
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::Arc;
use std::thread;
use std::time::{Duration, Instant};

use crate::affinity::analyze_affinity;
use crate::budget::{handle_budget_history, handle_token_estimate};
use crate::catalog::CatalogIndex;
use crate::json::{escape_json_str, extract_string_field, extract_u64_field};
use crate::kv_cache::KvCache;
use crate::pool::ThreadPool;
use crate::rate_limit::RateLimiter;
use crate::rp_parser::{parse_roleplay, plain_text, spoken_text};
use crate::sanitizer::sanitize_thai_rp;

pub const ENGINE_VERSION: &str = "0.4.0";

pub const BENCH_SAMPLE: &str =
    "*คิรินถอดเสื้อโค้ทกลิ่นสนคลุมไหล่ให้คุณเบาๆ ก่อนจะยิ้มอย่างอบอุ่น* \"หายใจเข้าลึกๆ นะครับ… ไม่ต้องกลัว ผมอยู่ตรงนี้\" [💭 กลิ่นของเธอทำให้ใจผมเต้นแรงขึ้นทุกที] /grad{คำสัญญาใต้แสงดาว}/";

struct State {
    started: Instant,
    requests: AtomicU64,
    cache_hits: AtomicU64,
    catalog: CatalogIndex,
    kv: KvCache,
    limiter: RateLimiter,
    pool_threads: usize,
}

pub fn run_benchmark(iterations: u64) -> String {
    let iters = iterations.clamp(100, 200_000);
    let t0 = Instant::now();
    let mut node_count = 0usize;
    let mut checksum = 0u64;

    for _ in 0..iters {
        let nodes = parse_roleplay(std::hint::black_box(BENCH_SAMPLE));
        let aff = analyze_affinity(std::hint::black_box(BENCH_SAMPLE));
        node_count = nodes.len();
        checksum = checksum.wrapping_add(aff.delta_romance as u64 + aff.warmth_score as u64);
    }
    std::hint::black_box(checksum);

    let total_us = t0.elapsed().as_micros() as u64;
    let ops_per_sec = if total_us > 0 {
        (iters as f64 / (total_us as f64 / 1_000_000.0)).round() as u64
    } else {
        iters * 1_000_000
    };

    format!(
        r#"{{"iterations":{},"total_us":{},"ops_per_sec":{},"node_count":{},"engine":"khui-engine-rust","version":"{}"}}"#,
        iters, total_us, ops_per_sec, node_count, ENGINE_VERSION
    )
}

pub fn serve(port: u16) -> std::io::Result<()> {
    let addr = format!("127.0.0.1:{}", port);
    let listener = TcpListener::bind(&addr)?;
    let pool_size = thread::available_parallelism()
        .map(|n| n.get())
        .unwrap_or(8)
        .clamp(4, 16);
    let pool = ThreadPool::new(pool_size);
    let state = Arc::new(State {
        started: Instant::now(),
        requests: AtomicU64::new(0),
        cache_hits: AtomicU64::new(0),
        catalog: CatalogIndex::new(),
        kv: KvCache::new(),
        limiter: RateLimiter::new(),
        pool_threads: pool.size(),
    });
    println!(
        "🦀 khui-engine v{} listening on http://{} (ThreadPool={}, Keep-Alive, TCP_NODELAY, KV Cache, RateLimiter)",
        ENGINE_VERSION, addr, pool.size()
    );

    for stream in listener.incoming() {
        let Ok(stream) = stream else { continue };
        let _ = stream.set_nodelay(true);
        let _ = stream.set_read_timeout(Some(Duration::from_secs(5)));
        let st = Arc::clone(&state);
        pool.execute(move || {
            let _ = handle_connection(stream, &st);
        });
    }
    Ok(())
}

/// Reads a single HTTP/1.1 request from a reusable buffer to support Keep-Alive pipelining.
/// Returns `Ok(None)` on clean EOF/timeout.
fn read_next_request(
    stream: &mut TcpStream,
    buf: &mut Vec<u8>,
) -> std::io::Result<Option<(String, String, String, bool)>> {
    let mut chunk = [0u8; 8192];
    let mut header_end: Option<usize> = None;
    let mut content_length = 0usize;
    let mut keep_alive = true;

    loop {
        if header_end.is_none() {
            if let Some(pos) = buf.windows(4).position(|w| w == b"\r\n\r\n") {
                let end = pos + 4;
                header_end = Some(end);
                let header_str = String::from_utf8_lossy(&buf[..pos]);
                for line in header_str.lines() {
                    if let Some((k, v)) = line.split_once(':') {
                        let key = k.trim();
                        let val = v.trim();
                        if key.eq_ignore_ascii_case("content-length") {
                            content_length = val.parse::<usize>().unwrap_or(0).min(8_388_608);
                        } else if key.eq_ignore_ascii_case("connection")
                            && val.eq_ignore_ascii_case("close")
                        {
                            keep_alive = false;
                        }
                    }
                }
            }
        }

        if let Some(end) = header_end {
            if buf.len() >= end + content_length {
                let head = String::from_utf8_lossy(&buf[..end]).into_owned();
                let mut first = head.lines().next().unwrap_or("").split_whitespace();
                let method = first.next().unwrap_or("").to_string();
                let path = first.next().unwrap_or("").to_string();
                let body_end = end + content_length;
                let body = String::from_utf8_lossy(&buf[end..body_end]).into_owned();
                buf.drain(..body_end);
                return Ok(Some((method, path, body, keep_alive)));
            }
        }

        match stream.read(&mut chunk) {
            Ok(0) => return Ok(None),
            Ok(n) => buf.extend_from_slice(&chunk[..n]),
            Err(ref e)
                if e.kind() == std::io::ErrorKind::WouldBlock
                    || e.kind() == std::io::ErrorKind::TimedOut =>
            {
                return Ok(None);
            }
            Err(e) => return Err(e),
        }
    }
}

fn send_json(
    stream: &mut TcpStream,
    status: &str,
    body: &str,
    keep_alive: bool,
) -> std::io::Result<()> {
    let bytes = body.as_bytes();
    let conn = if keep_alive {
        "keep-alive\r\nKeep-Alive: timeout=5, max=100"
    } else {
        "close"
    };
    let resp = format!(
        "HTTP/1.1 {}\r\nContent-Type: application/json; charset=utf-8\r\nContent-Length: {}\r\nConnection: {}\r\n\r\n",
        status,
        bytes.len(),
        conn
    );
    stream.write_all(resp.as_bytes())?;
    stream.write_all(bytes)?;
    stream.flush()
}

fn parse_query_u64(query: &str, key: &str) -> Option<u64> {
    for pair in query.split('&') {
        if let Some((k, v)) = pair.split_once('=') {
            if k == key {
                return v.parse::<u64>().ok();
            }
        }
    }
    None
}

fn handle_connection(mut stream: TcpStream, state: &State) -> std::io::Result<()> {
    let mut buf = Vec::with_capacity(8192);
    let mut handled = 0u32;

    while handled < 100 {
        let Some((method, path, body, client_keep_alive)) =
            read_next_request(&mut stream, &mut buf)?
        else {
            break;
        };
        handled += 1;
        let keep_alive = client_keep_alive && handled < 100;
        let (path_clean, query) = match path.split_once('?') {
            Some((p, q)) => (p, q),
            None => (path.as_str(), ""),
        };
        let served = state.requests.fetch_add(1, Ordering::Relaxed) + 1;

        if let Some(kv_key) = path_clean.strip_prefix("/kv/") {
            if !kv_key.is_empty() {
                match method.as_str() {
                    "GET" => {
                        if let Some(val) = state.kv.get(kv_key) {
                            send_json(&mut stream, "200 OK", &val, keep_alive)?;
                        } else {
                            send_json(&mut stream, "404 Not Found", r#"{"hit":false}"#, keep_alive)?;
                        }
                    }
                    "PUT" => {
                        let ttl = parse_query_u64(query, "ttl").unwrap_or(60);
                        state.kv.set(kv_key.to_string(), body, ttl);
                        send_json(&mut stream, "200 OK", r#"{"cached":true}"#, keep_alive)?;
                    }
                    "DELETE" => {
                        state.kv.delete(kv_key);
                        send_json(&mut stream, "200 OK", r#"{"deleted":true}"#, keep_alive)?;
                    }
                    _ => {
                        send_json(
                            &mut stream,
                            "405 Method Not Allowed",
                            r#"{"error":"method not allowed"}"#,
                            keep_alive,
                        )?;
                    }
                }
                if !keep_alive {
                    break;
                }
                continue;
            }
        }

        match (method.as_str(), path_clean) {
            ("GET", "/health") => {
                let uptime_ms = state.started.elapsed().as_millis() as u64;
                let indexed = state.catalog.count();
                let hits = state.cache_hits.load(Ordering::Relaxed);
                let (kv_keys, kv_hits) = state.kv.stats();
                let rl_checks = state.limiter.total_checks();
                let json = format!(
                    r#"{{"status":"ok","engine":"khui-engine-rust","version":"{}","uptime_ms":{},"requests_served":{},"indexed_characters":{},"cache_hits":{},"kv_keys":{},"kv_hits":{},"rate_limit_checks":{},"pool_threads":{}}}"#,
                    ENGINE_VERSION,
                    uptime_ms,
                    served,
                    indexed,
                    hits,
                    kv_keys,
                    kv_hits,
                    rl_checks,
                    state.pool_threads
                );
                send_json(&mut stream, "200 OK", &json, keep_alive)?;
            }
            ("POST", "/rate-limit/check") => {
                let key = extract_string_field(&body, "key").unwrap_or_default();
                let limit = extract_u64_field(&body, "limit").unwrap_or(30);
                let window_ms = extract_u64_field(&body, "window_ms").unwrap_or(60_000);
                let res = state.limiter.check(&key, limit, window_ms);
                let json = format!(
                    r#"{{"allowed":{},"remaining":{},"retry_after":{},"engine":"khui-engine-rust"}}"#,
                    res.allowed, res.remaining, res.retry_after
                );
                send_json(&mut stream, "200 OK", &json, keep_alive)?;
            }
            ("POST", "/rate-limit/reset") => {
                state.limiter.reset();
                send_json(&mut stream, "200 OK", r#"{"reset":true}"#, keep_alive)?;
            }
            ("POST", "/parse-rp") => {
                let text = extract_string_field(&body, "text").unwrap_or_default();
                let t0 = Instant::now();
                let nodes = parse_roleplay(&text);
                let plain = plain_text(&text);
                let spoken = spoken_text(&text);
                let elapsed_us = t0.elapsed().as_micros() as u64;

                let nodes_json: Vec<String> = nodes
                    .iter()
                    .map(|n| {
                        format!(
                            r#"{{"type":"{}","value":"{}"}}"#,
                            n.kind.as_str(),
                            escape_json_str(&n.value)
                        )
                    })
                    .collect();

                let json = format!(
                    r#"{{"nodes":[{}],"plain_text":"{}","spoken_text":"{}","elapsed_us":{},"engine":"khui-engine-rust"}}"#,
                    nodes_json.join(","),
                    escape_json_str(&plain),
                    escape_json_str(&spoken),
                    elapsed_us
                );
                send_json(&mut stream, "200 OK", &json, keep_alive)?;
            }
            ("POST", "/analyze-affinity") => {
                let text = extract_string_field(&body, "text").unwrap_or_default();
                let t0 = Instant::now();
                let aff = analyze_affinity(&text);
                let elapsed_us = t0.elapsed().as_micros() as u64;

                let json = format!(
                    r#"{{"delta_romance":{},"delta_intimacy":{},"warmth_score":{},"mood":"{}","mood_th":"{}","elapsed_us":{},"engine":"khui-engine-rust"}}"#,
                    aff.delta_romance,
                    aff.delta_intimacy,
                    aff.warmth_score,
                    aff.mood,
                    escape_json_str(aff.mood_th),
                    elapsed_us
                );
                send_json(&mut stream, "200 OK", &json, keep_alive)?;
            }
            ("POST", "/budget-tokens") => {
                let json = handle_token_estimate(&body);
                send_json(&mut stream, "200 OK", &json, keep_alive)?;
            }
            ("POST", "/budget-history") => {
                let json = handle_budget_history(&body);
                send_json(&mut stream, "200 OK", &json, keep_alive)?;
            }
            ("POST", "/sanitize-rp") => {
                let text = extract_string_field(&body, "text").unwrap_or_default();
                let t0 = Instant::now();
                let (clean, removed) = sanitize_thai_rp(&text);
                let elapsed_us = t0.elapsed().as_micros() as u64;
                let json = format!(
                    r#"{{"text":"{}","removed":{},"elapsed_us":{},"engine":"khui-engine-rust"}}"#,
                    escape_json_str(&clean),
                    removed,
                    elapsed_us
                );
                send_json(&mut stream, "200 OK", &json, keep_alive)?;
            }
            ("POST", "/catalog/sync") => {
                let (count, elapsed_us) = state.catalog.sync_tsv(&body);
                let json = format!(
                    r#"{{"indexed":{},"elapsed_us":{},"engine":"khui-engine-rust"}}"#,
                    count, elapsed_us
                );
                send_json(&mut stream, "200 OK", &json, keep_alive)?;
            }
            ("POST", "/catalog/search") => {
                let json = state.catalog.search_from_json(&body);
                send_json(&mut stream, "200 OK", &json, keep_alive)?;
            }
            ("POST", "/catalog/recommend") => {
                let json = state.catalog.recommend_from_json(&body);
                send_json(&mut stream, "200 OK", &json, keep_alive)?;
            }
            ("GET", "/catalog/cache") => {
                if let Some(cached) = state.catalog.get_cached_json(120) {
                    state.cache_hits.fetch_add(1, Ordering::Relaxed);
                    send_json(&mut stream, "200 OK", &cached, keep_alive)?;
                } else {
                    send_json(&mut stream, "404 Not Found", r#"{"hit":false}"#, keep_alive)?;
                }
            }
            ("PUT", "/catalog/cache") => {
                state.catalog.set_cached_json(body);
                send_json(&mut stream, "200 OK", r#"{"cached":true}"#, keep_alive)?;
            }
            ("DELETE", "/catalog/cache") => {
                state.catalog.invalidate_cache();
                send_json(&mut stream, "200 OK", r#"{"invalidated":true}"#, keep_alive)?;
            }
            ("POST", "/bench") => {
                let iters = extract_u64_field(&body, "iterations").unwrap_or(10_000);
                let json = run_benchmark(iters);
                send_json(&mut stream, "200 OK", &json, keep_alive)?;
            }
            _ => {
                send_json(
                    &mut stream,
                    "404 Not Found",
                    r#"{"error":"not found"}"#,
                    keep_alive,
                )?;
            }
        }

        if !keep_alive {
            break;
        }
    }

    Ok(())
}
