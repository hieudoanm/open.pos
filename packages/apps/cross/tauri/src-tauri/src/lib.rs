#[tauri::command]
fn open_customer_display(app: tauri::AppHandle) -> Result<(), String> {
    use tauri::{Manager, WebviewUrl, WebviewWindowBuilder};

    let label = "customer-display";
    if let Some(window) = app.get_webview_window(label) {
        window.set_focus().map_err(|error| error.to_string())?;
        return Ok(());
    }

    WebviewWindowBuilder::new(&app, label, WebviewUrl::App("index.html?display".into()))
        .title("Open POS — Customer display")
        .inner_size(1024.0, 640.0)
        .resizable(true)
        .always_on_top(true)
        .center()
        .build()
        .map_err(|error| error.to_string())?;

    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![open_customer_display])
        .run(tauri::generate_context!())
        .expect("error while building the Open POS desktop application");
}
