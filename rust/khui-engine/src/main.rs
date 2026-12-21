mod affinity;
mod budget;
mod catalog;
mod json;
mod kv_cache;
mod pool;
mod rate_limit;
mod rp_parser;
mod sanitizer;
mod server;

use std::env;

fn main() {
    let args: Vec<String> = env::args().collect();

    if args.iter().any(|a| a == "--bench") {
        let iters = args
            .windows(2)
            .find(|w| w[0] == "--iterations")
            .and_then(|w| w[1].parse::<u64>().ok())
            .unwrap_or(10_000);
        println!("{}", server::run_benchmark(iters));
        return;
    }

    let port = args
        .windows(2)
        .find(|w| w[0] == "--port")
        .and_then(|w| w[1].parse::<u16>().ok())
        .unwrap_or(4001);

    if let Err(err) = server::serve(port) {
        eprintln!("khui-engine failed to start: {}", err);
        std::process::exit(1);
    }
}
