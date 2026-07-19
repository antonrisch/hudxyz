//! Synthetic MRBD D-pad key injection into the target WebView.

use crate::commands::{DeviceIntent, KeyPhase};

/// KeyboardEvent `key` / `code` for each device intent (matches apps/web simulator).
pub fn key_for_intent(intent: DeviceIntent) -> (&'static str, &'static str) {
    match intent {
        DeviceIntent::Up => ("ArrowUp", "ArrowUp"),
        DeviceIntent::Down => ("ArrowDown", "ArrowDown"),
        DeviceIntent::Left => ("ArrowLeft", "ArrowLeft"),
        DeviceIntent::Right => ("ArrowRight", "ArrowRight"),
        DeviceIntent::Select => ("Enter", "Enter"),
        DeviceIntent::Back => ("Escape", "Escape"),
    }
}

/// Build JS that dispatches a KeyboardEvent in the target document.
/// Values are JSON-encoded so they cannot break out of the string literal.
/// Synthetic events have `isTrusted === false`.
///
/// Select/Enter: if the keydown is not `preventDefault`'d, click the focused
/// activatable control (same idea as apps/web `dispatchDeviceKey`).
pub fn device_key_script(intent: DeviceIntent, phase: KeyPhase) -> String {
    let (key, code) = key_for_intent(intent);
    let key_json = serde_json::to_string(key).unwrap();
    let code_json = serde_json::to_string(code).unwrap();
    let event_type = match phase {
        KeyPhase::Down => "keydown",
        KeyPhase::Up => "keyup",
    };
    let event_type_json = serde_json::to_string(event_type).unwrap();
    let activate_on_enter = matches!((intent, phase), (DeviceIntent::Select, KeyPhase::Down));

    format!(
        r#"(function(){{
  var key = {key_json};
  var code = {code_json};
  var type = {event_type_json};
  var doc = document;
  var target = doc.activeElement;
  if (!target || target === doc.body || target === doc.documentElement) {{
    target = doc.querySelector('.focusable:not([disabled]):not(.hidden)')
      || doc.querySelector('.screen.active .focusable')
      || doc.body
      || doc.documentElement;
  }}
  if (!target) return;
  try {{ target.focus({{ preventScroll: true }}); }} catch (e) {{}}
  var ev = new KeyboardEvent(type, {{
    key: key,
    code: code,
    bubbles: true,
    cancelable: true
  }});
  var handled = !target.dispatchEvent(ev);
  if ({activate} && !handled) {{
    var el = doc.activeElement || target;
    if (el && el.matches && el.matches('button, a[href], input:not([type="hidden"]), select, textarea, [role="button"], [role="menuitem"], .focusable')) {{
      try {{ el.click(); }} catch (e) {{}}
    }}
  }}
}})();"#,
        activate = if activate_on_enter { "true" } else { "false" },
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn script_contains_encoded_key() {
        let js = device_key_script(DeviceIntent::Up, KeyPhase::Down);
        assert!(js.contains(r#"var key = "ArrowUp";"#));
        assert!(js.contains(r#"var code = "ArrowUp";"#));
        assert!(js.contains(r#"var type = "keydown";"#));
        assert!(!js.contains("var key = ArrowUp"));
    }

    #[test]
    fn select_down_enables_click_fallback() {
        let js = device_key_script(DeviceIntent::Select, KeyPhase::Down);
        assert!(js.contains("true && !handled"));
        assert!(js.contains(".focusable"));
    }

    #[test]
    fn resolves_focusable_selector() {
        let js = device_key_script(DeviceIntent::Down, KeyPhase::Down);
        assert!(js.contains("querySelector('.focusable:not([disabled]):not(.hidden)')"));
    }
}
