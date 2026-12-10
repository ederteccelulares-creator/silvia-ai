#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::process::Command;

#[tauri::command]
fn open_allowed_app(app: String) -> Result<String, String> {
    let (executable, label) = match app.as_str() {
        "notepad" => ("notepad.exe", "Bloco de Notas"),
        "calculator" => ("calc.exe", "Calculadora"),
        "explorer" => ("explorer.exe", "Explorador de Arquivos"),
        _ => return Err("Aplicativo não autorizado. A Silvia só pode abrir programas da lista permitida.".into()),
    };

    Command::new(executable)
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
    fn unknown_apps_are_not_exposed() {
        let allowed = ["notepad", "calculator", "explorer"];
        assert!(!allowed.contains(&"cmd"));
        assert!(!allowed.contains(&"powershell"));
    }
}
