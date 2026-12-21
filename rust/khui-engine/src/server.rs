use std::io::{Read, Write};
use std::net::{TcpListener, TcpStream};
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::Arc;
use std::thread;
use std::time::Instant;

use crate::affinity::analyze_affinity;
use crate::budget::handle_token_estimate;
use crate::catalog::CatalogIndex;
use crate::json::{escape_json_str, extract_string_field, extract_u64_field};
use crate::rp_parser::{parse_roleplay, plain_text, spoken_text};
use crate::sanitizer::sanitize_thai_rp;

pub const ENGINE_VERSION: &str = "0.3.0";

pub const BENCH_SAMPLE: &str =
    "*คิรินถอดเสื้อโค้ทกลิ่นสนคลุมไหล่ให้คุณเบาๆ ก่อนจะยิ้มอย่างอบอุ่น* \"หายใจเข้าลึกๆ นะครับ… ไม่ต้องกลัว ผมอยู่ตรงนี้\" [💭 กลิ่นของเธอทำให้ใจผมเต้นแรงขึ้นทุกที] /grad{คำสัญญาใต้แสงดาว}/";

struct State {
    started: Instant,
    requests: AtomicU64,
    cache_hits: AtomicU64,
    catalog: CatalogIndex,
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
    let state = Arc::new(State {
        started: Instant::now(),
        requests: AtomicU64::new(0),
        cache_hits: AtomicU64::new(0),
        catalog: CatalogIndex::new(),
    });
    println!(
        "🦀 khui-engine v{} listening on http://{} (TCP_NODELAY + Catalog Index + RAM Cache)",
        ENGINE_VERSION, addr
    );

    for stream in listener.incoming() {
        let Ok(stream) = stream else { continue };
        // Eliminate Nagle's algorithm 40-200ms loopback delay on Windows
        let _ = stream.set_nodelay(true);
        let st = Arc::clone(&state);
        thread::spawn(move || {
            let _ = handle_client(stream, &st);
        });
    }
    Ok(())
}

fn read_http_request(stream: &mut TcpStream) -> std::io::Result<(String, String, String)> {
    let mut buf = Vec::with_capacity(8192);
    let mut chunk = [0u8; 8192];
    let mut header_end = None;
    let mut content_length = 0usize;

    loop {
        let n = stream.read(&mut chunk)?;
        if n == 0 {
            break;
        }
        buf.extend_from_slice(&chunk[..n]);

        if header_end.is_none() {
            if let Some(pos) = buf.windows(4).position(|w| w == b"\r\n\r\n") {
                let end = pos + 4;
                header_end = Some(end);
                let header_str = String::from_utf8_lossy(&buf[..pos]);
                for line in header_str.lines() {
                    if let Some((k, v)) = line.split_once(':') {
                        if k.trim().eq_ignore_ascii_case("content-length") {
                            content_length = v.trim().parse::<usize>().unwrap_or(0).min(8_388_608);
                        }
                    }
                }
            }
        }

        if let Some(end) = header_end {
            if buf.len() >= end + content_length {
                break;
            }
        }
    }

    let Some(end) = header_end else {
        return Ok(("".into(), "".into(), "".into()));
    };

    let head = String::from_utf8_lossy(&buf[..end]).into_owned();
    let mut first = head.lines().next().unwrap_or("").split_whitespace();
    let method = first.next().unwrap_or("").to_string();
    let path = first.next().unwrap_or("").to_string();
    let body_end = (end + content_length).min(buf.len());
    let body = String::from_utf8_lossy(&buf[end..body_end]).into_owned();
    Ok((method, path, body))
}

fn send_json(stream: &mut TcpStream, status: &str, body: &str) -> std::io::Result<()> {
    let bytes = body.as_bytes();
    let resp = format!(
        "HTTP/1.1 {}\r\nContent-Type: application/json; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\n\r\n",
        status,
        bytes.len()
    );
    stream.write_all(resp.as_bytes())?;
    stream.write_all(bytes)?;
    stream.flush()
}

fn handle_client(mut stream: TcpStream, state: &State) -> std::io::Result<()> {
    let (method, path, body) = read_http_request(&mut stream)?;
    let path_clean = path.split('?').next().unwrap_or(&path);
    let served = state.requests.fetch_add(1, Ordering::Relaxed) + 1;

    match (method.as_str(), path_clean) {
        ("GET", "/health") => {
            let uptime_ms = state.started.elapsed().as_millis() as u64;
            let indexed = state.catalog.count();
            let hits = state.cache_hits.load(Ordering::Relaxed);
            let json = format!(
                r#"{{"status":"ok","engine":"khui-engine-rust","version":"{}","uptime_ms":{},"requests_served":{},"indexed_characters":{},"cache_hits":{}}}"#,
                ENGINE_VERSION, uptime_ms, served, indexed, hits
            );
            send_json(&mut stream, "200 OK", &json)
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
                .map(|n| format!(r#"{{"type":"{}","value":"{}"}}"#, n.kind.as_str(), escape_json_str(&n.value)))
                .collect();

            let json = format!(
                r#"{{"nodes":[{}],"plain_text":"{}","spoken_text":"{}","elapsed_us":{},"engine":"khui-engine-rust"}}"#,
                nodes_json.join(","),
                escape_json_str(&plain),
                escape_json_str(&spoken),
                elapsed_us
            );
            send_json(&mut stream, "200 OK", &json)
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
            send_json(&mut stream, "200 OK", &json)
        }
        ("POST", "/budget-tokens") => {
            let json = handle_token_estimate(&body);
            send_json(&mut stream, "200 OK", &json)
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
            send_json(&mut stream, "200 OK", &json)
        }
        ("POST", "/catalog/sync") => {
            let (count, elapsed_us) = state.catalog.sync_tsv(&body);
            let json = format!(
                r#"{{"indexed":{},"elapsed_us":{},"engine":"khui-engine-rust"}}"#,
                count, elapsed_us
            );
            send_json(&mut stream, "200 OK", &json)
        }
        ("POST", "/catalog/search") => {
            let json = state.catalog.search_from_json(&body);
            send_json(&mut stream, "200 OK", &json)
        }
        ("GET", "/catalog/cache") => {
            if let Some(cached) = state.catalog.get_cached_json(120) {
                state.cache_hits.fetch_add(1, Ordering::Relaxed);
                send_json(&mut stream, "200 OK", &cached)
            } else {
                send_json(&mut stream, "404 Not Found", r#"{"hit":false}"#)
            }
        }
        ("PUT", "/catalog/cache") => {
            state.catalog.set_cached_json(body);
            send_json(&mut stream, "200 OK", r#"{"cached":true}"#)
        }
        ("DELETE", "/catalog/cache") => {
            state.catalog.invalidate_cache();
            send_json(&mut stream, "200 OK", r#"{"invalidated":true}"#)
        }
        ("POST", "/bench") => {
            let iters = extract_u64_field(&body, "iterations").unwrap_or(10_000);
            let json = run_benchmark(iters);
            send_json(&mut stream, "200 OK", &json)
        }
        _ => send_json(&mut stream, "404 Not Found", r#"{"error":"not found"}"#),
    }
}
