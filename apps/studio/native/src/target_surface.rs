//! Narrow replaceable surface over the isolated target WebView.
//! Later Chromium/CEF backends can implement the same operations.

use wry::dpi::{LogicalPosition, LogicalSize};
use wry::{Rect, WebView};

#[derive(Debug, Clone, Copy)]
pub struct Bounds {
    pub x: f64,
    pub y: f64,
    pub width: f64,
    pub height: f64,
}

impl Bounds {
    pub const VIEWPORT: f64 = 600.0;

    pub fn to_rect(self) -> Rect {
        Rect {
            position: LogicalPosition::new(self.x, self.y).into(),
            size: LogicalSize::new(self.width, self.height).into(),
        }
    }
}

pub struct TargetSurface {
    webview: WebView,
}

impl TargetSurface {
    pub fn new(webview: WebView) -> Self {
        Self { webview }
    }

    pub fn navigate(&self, url: &str) -> wry::Result<()> {
        self.webview.load_url(url)
    }

    pub fn reload(&self) -> wry::Result<()> {
        self.webview.reload()
    }

    pub fn set_bounds(&self, bounds: Bounds) -> wry::Result<()> {
        self.webview.set_bounds(bounds.to_rect())
    }

    pub fn focus(&self) -> wry::Result<()> {
        self.webview.focus()
    }

    pub fn evaluate_script(&self, script: &str) -> wry::Result<()> {
        self.webview.evaluate_script(script)
    }

    pub fn open_devtools(&self) {
        self.webview.open_devtools();
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn viewport_constant() {
        assert_eq!(Bounds::VIEWPORT, 600.0);
    }
}
