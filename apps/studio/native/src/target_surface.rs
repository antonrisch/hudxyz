//! Narrow replaceable surface over the isolated target WebView.
//! Later Chromium/CEF backends can implement the same operations without
//! rewriting chrome IPC — keep Wry types private to this module.

use wry::dpi::{LogicalPosition, LogicalSize};
use wry::{Rect, WebView};

#[cfg(target_os = "macos")]
use wry::WebViewExtMacOS;

/// Backend-neutral result for surface operations.
pub type SurfaceResult = Result<(), String>;

#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Bounds {
    pub x: f64,
    pub y: f64,
    pub width: f64,
    pub height: f64,
}

impl Bounds {
    pub const VIEWPORT: f64 = 600.0;

    /// Validate finite positive dimensions and snap to whole logical pixels.
    /// Enforces the MRBD 600×600 contract after snap.
    pub fn try_from_logical(x: f64, y: f64, width: f64, height: f64) -> Result<Self, String> {
        if ![x, y, width, height].into_iter().all(f64::is_finite) {
            return Err("bounds must be finite".into());
        }
        if width <= 0.0 || height <= 0.0 {
            return Err("bounds must be positive".into());
        }
        let snapped = Self {
            x,
            y,
            width,
            height,
        }
        .snapped();
        if (snapped.width - Self::VIEWPORT).abs() > 0.5
            || (snapped.height - Self::VIEWPORT).abs() > 0.5
        {
            return Err(format!(
                "bounds must be {}×{} (got {}×{})",
                Self::VIEWPORT,
                Self::VIEWPORT,
                snapped.width,
                snapped.height
            ));
        }
        Ok(Self {
            x: snapped.x,
            y: snapped.y,
            width: Self::VIEWPORT,
            height: Self::VIEWPORT,
        })
    }

    /// Snap to whole logical pixels — subpixel `setFrame` thrash resets NSCursor.
    pub fn snapped(self) -> Self {
        Self {
            x: self.x.round(),
            y: self.y.round(),
            width: self.width.round().max(1.0),
            height: self.height.round().max(1.0),
        }
    }

    pub(crate) fn to_rect(self) -> Rect {
        Rect {
            position: LogicalPosition::new(self.x, self.y).into(),
            size: LogicalSize::new(self.width, self.height).into(),
        }
    }
}

pub struct TargetSurface {
    webview: WebView,
    last_bounds: Option<Bounds>,
}

impl TargetSurface {
    pub fn new(webview: WebView) -> Self {
        Self {
            webview,
            last_bounds: None,
        }
    }

    /// Nest the target under chrome so AppKit hit-tests / cursor updates walk a
    /// real parent→child tree. Sibling overlapping WKWebViews leak cursor rects.
    #[cfg(target_os = "macos")]
    pub fn nest_under_chrome(&self, chrome: &WebView) {
        let chrome_view = chrome.webview();
        let target_view = self.webview.webview();
        target_view.removeFromSuperview();
        chrome_view.addSubview(&target_view);
    }

    #[cfg(not(target_os = "macos"))]
    pub fn nest_under_chrome(&self, _chrome: &WebView) {}

    pub fn navigate(&self, url: &str) -> SurfaceResult {
        self.webview.load_url(url).map_err(|e| e.to_string())
    }

    pub fn reload(&self) -> SurfaceResult {
        self.webview.reload().map_err(|e| e.to_string())
    }

    pub fn set_bounds(&mut self, bounds: Bounds) -> SurfaceResult {
        if self.last_bounds == Some(bounds) {
            return Ok(());
        }
        self.webview
            .set_bounds(bounds.to_rect())
            .map_err(|e| e.to_string())?;
        self.last_bounds = Some(bounds);
        Ok(())
    }

    pub fn focus(&self) -> SurfaceResult {
        self.webview.focus().map_err(|e| e.to_string())
    }

    pub fn evaluate_script(&self, script: &str) -> SurfaceResult {
        self.webview
            .evaluate_script(script)
            .map_err(|e| e.to_string())
    }

    pub fn open_devtools(&self) {
        self.webview.open_devtools();
    }

    /// Borrow the underlying wry WebView (cursor guard / nesting).
    pub fn webview(&self) -> &WebView {
        &self.webview
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn viewport_constant() {
        assert_eq!(Bounds::VIEWPORT, 600.0);
    }

    #[test]
    fn snaps_subpixels() {
        let b = Bounds {
            x: 10.4,
            y: 20.6,
            width: 600.2,
            height: 600.8,
        }
        .snapped();
        assert_eq!(b.x, 10.0);
        assert_eq!(b.y, 21.0);
        assert_eq!(b.width, 600.0);
        assert_eq!(b.height, 601.0);
    }

    #[test]
    fn try_from_logical_accepts_viewport() {
        let b = Bounds::try_from_logical(12.2, 40.8, 600.1, 599.6).unwrap();
        assert_eq!(b.width, 600.0);
        assert_eq!(b.height, 600.0);
        assert_eq!(b.x, 12.0);
        assert_eq!(b.y, 41.0);
    }

    #[test]
    fn try_from_logical_rejects_nan() {
        assert!(Bounds::try_from_logical(0.0, 0.0, f64::NAN, 600.0).is_err());
    }

    #[test]
    fn try_from_logical_rejects_wrong_size() {
        assert!(Bounds::try_from_logical(0.0, 0.0, 800.0, 600.0).is_err());
    }
}
