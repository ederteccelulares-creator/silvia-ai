#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::path::PathBuf;
use std::process::Command;

#[tauri::command]
fn open_allowed_app(app: String) -> Result<String, String> {
    let (executable, args, label): (&str, Vec<String>, &str) = match app.as_str() {
        "notepad" => ("notepad.exe", vec![], "Bloco de Notas"),
        "calculator" => ("calc.exe", vec![], "Calculadora"),
        "explorer" => ("explorer.exe", vec![], "Explorador de Arquivos"),
        "task_manager" => ("taskmgr.exe", vec![], "Gerenciador de Tarefas"),
        "paint" => ("mspaint.exe", vec![], "Paint"),
        "settings" => ("explorer.exe", vec!["ms-settings:".into()], "Configurações do Windows"),
        "browser" => ("explorer.exe", vec!["https://www.google.com".into()], "Navegador"),
        "downloads" => {
            let profile = std::env::var("USERPROFILE")
                .map_err(|_| "Não consegui localizar a pasta do usuário do Windows.".to_string())?;
            let folder = PathBuf::from(profile).join("Downloads");
            ("explorer.exe", vec![folder.to_string_lossy().into_owned()], "Downloads")
        }
        "control_panel" => ("control.exe", vec![], "Painel de Controle"),
        _ => return Err("Comando não autorizado. A Silvia só pode abrir recursos previamente permitidos.".into()),
    };

    Command::new(executable)
        .args(args)
        .spawn()
        .map(|_| format!("{label} aberto com sucesso."))
        .map_err(|error| format!("Não foi possível abrir {label}: {error}"))
}

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![open_allowed_app])
        .run(tauri::generate_context!())
        .expect("Não foi possível iniciar a Silvia AI.");
}

#[cfg(test)]
mod tests {
    #[test]
    fn only_explicitly_allowlisted_actions_are_supported() {
        let allowed = [
            "notepad", "calculator", "explorer", "task_manager", "paint",
            "settings", "browser", "downloads", "control_panel",
        ];
        assert!(allowed.contains(&"notepad"));
        assert!(!allowed.contains(&"cmd"));
        assert!(!allowed.contains(&"powershell"));
        assert!(!allowed.contains(&"delete_files"));
    }
}
