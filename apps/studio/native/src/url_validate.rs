//! Target URL validation for the isolated app WebView.

use url::Url;

/// Accept only http(s) URLs with a host. Rejects empty, file:, javascript:, data:, etc.
///
/// Schemeless input like `localhost:5173` is normalized to `http://…` (matches chrome UX).
pub fn validate_target_url(raw: &str) -> Result<Url, String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Err("url is empty".into());
    }

    let candidate = if trimmed.contains("://") {
        trimmed.to_string()
    } else {
        format!("http://{trimmed}")
    };

    let parsed = Url::parse(&candidate).map_err(|e| format!("invalid url: {e}"))?;
    match parsed.scheme() {
        "http" | "https" => {}
        other => return Err(format!("unsupported scheme: {other}")),
    }

    if parsed.host_str().is_none() {
        return Err("url is missing a host".into());
    }

    Ok(parsed)
}

/// True when a top-level target navigation URL is allowed (http/https only).
pub fn is_allowed_target_navigation(raw: &str) -> bool {
    validate_target_url(raw).is_ok()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn accepts_localhost_http() {
        let u = validate_target_url("http://localhost:5173/").unwrap();
        assert_eq!(u.host_str(), Some("localhost"));
    }

    #[test]
    fn accepts_schemeless_like_chrome() {
        let u = validate_target_url("localhost:5173").unwrap();
        assert_eq!(u.scheme(), "http");
        assert_eq!(u.host_str(), Some("localhost"));
        assert_eq!(u.port(), Some(5173));
    }

    #[test]
    fn accepts_https() {
        assert!(validate_target_url("https://example.com").is_ok());
    }

    #[test]
    fn rejects_file() {
        assert!(validate_target_url("file:///tmp/x.html").is_err());
    }

    #[test]
    fn rejects_javascript() {
        assert!(validate_target_url("javascript:alert(1)").is_err());
    }

    #[test]
    fn navigation_policy_matches_validate() {
        assert!(is_allowed_target_navigation("http://127.0.0.1:3000/"));
        assert!(!is_allowed_target_navigation("file:///etc/passwd"));
        assert!(!is_allowed_target_navigation("about:blank"));
    }
}
