//! Exact origin checks for the trusted Studio chrome WebView.

use url::Url;

const CHROME_HOSTS: &[&str] = &["127.0.0.1", "localhost"];
const CHROME_PORT: u16 = 5174;

/// Whether a navigation URL is allowed for the chrome WebView.
///
/// Exact host + port match — not a string prefix (rejects `127.0.0.1:5174.evil`).
pub fn is_allowed_chrome_navigation(raw: &str) -> bool {
    if raw == "about:blank" {
        return true;
    }
    let Ok(url) = Url::parse(raw) else {
        return false;
    };
    if url.scheme() != "http" {
        return false;
    }
    let Some(host) = url.host_str() else {
        return false;
    };
    if !CHROME_HOSTS.contains(&host) {
        return false;
    }
    match url.port() {
        Some(port) => port == CHROME_PORT,
        // http default port is 80 — never allow bare host without 5174.
        None => false,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn allows_loopback_vite() {
        assert!(is_allowed_chrome_navigation("http://127.0.0.1:5174/"));
        assert!(is_allowed_chrome_navigation("http://127.0.0.1:5174/?url=http://localhost:3000/"));
        assert!(is_allowed_chrome_navigation("http://localhost:5174/"));
        assert!(is_allowed_chrome_navigation("about:blank"));
    }

    #[test]
    fn rejects_prefix_bypass() {
        assert!(!is_allowed_chrome_navigation("http://127.0.0.1:5174.evil.example/"));
        assert!(!is_allowed_chrome_navigation("http://127.0.0.1:51745/"));
        assert!(!is_allowed_chrome_navigation("http://evil127.0.0.1:5174/"));
        assert!(!is_allowed_chrome_navigation("https://127.0.0.1:5174/"));
        assert!(!is_allowed_chrome_navigation("http://127.0.0.1/"));
        assert!(!is_allowed_chrome_navigation("javascript:alert(1)"));
    }
}
