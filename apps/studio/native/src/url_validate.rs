//! Target URL validation for the isolated app WebView.

use url::Url;

/// Accept only http(s) URLs with a host. Rejects empty, file:, javascript:, data:, etc.
pub fn validate_target_url(raw: &str) -> Result<Url, String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Err("url is empty".into());
    }

    let parsed = Url::parse(trimmed).map_err(|e| format!("invalid url: {e}"))?;
    match parsed.scheme() {
        "http" | "https" => {}
        other => return Err(format!("unsupported scheme: {other}")),
    }

    if parsed.host_str().is_none() {
        return Err("url is missing a host".into());
    }

    Ok(parsed)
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
}
