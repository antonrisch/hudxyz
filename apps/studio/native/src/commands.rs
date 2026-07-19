//! Typed chrome → host IPC commands.

use serde::Deserialize;

#[derive(Debug, Clone, Deserialize)]
#[serde(tag = "type", rename_all = "snake_case")]
pub enum ChromeCommand {
    Navigate { url: String },
    Reload,
    SetTargetBounds {
        x: f64,
        y: f64,
        width: f64,
        height: f64,
    },
    FocusTarget,
    DeviceKey {
        intent: DeviceIntent,
        phase: KeyPhase,
    },
    OpenDevtools,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum DeviceIntent {
    Up,
    Down,
    Left,
    Right,
    Select,
    Back,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum KeyPhase {
    Down,
    Up,
}

impl ChromeCommand {
    pub fn parse(raw: &str) -> Result<Self, String> {
        serde_json::from_str(raw).map_err(|e| format!("invalid chrome ipc: {e}"))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_navigate() {
        let cmd = ChromeCommand::parse(r#"{"type":"navigate","url":"http://localhost:5173"}"#)
            .unwrap();
        match cmd {
            ChromeCommand::Navigate { url } => assert_eq!(url, "http://localhost:5173"),
            other => panic!("unexpected {other:?}"),
        }
    }

    #[test]
    fn parses_device_key() {
        let cmd =
            ChromeCommand::parse(r#"{"type":"device_key","intent":"select","phase":"down"}"#)
                .unwrap();
        match cmd {
            ChromeCommand::DeviceKey { intent, phase } => {
                assert_eq!(intent, DeviceIntent::Select);
                assert_eq!(phase, KeyPhase::Down);
            }
            other => panic!("unexpected {other:?}"),
        }
    }

    #[test]
    fn rejects_garbage() {
        assert!(ChromeCommand::parse("not-json").is_err());
    }
}
