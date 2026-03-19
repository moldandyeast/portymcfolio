mod commands;
mod index;
mod types;
mod watcher;

use watcher::WatcherState;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_opener::init())
        .manage(WatcherState::new())
        .invoke_handler(tauri::generate_handler![
            commands::select_vault,
            commands::list_projects,
            commands::create_project,
            commands::rename_project,
            commands::delete_project,
            commands::read_readme,
            commands::write_readme,
            commands::get_file_list,
            commands::delete_file,
            commands::copy_files_to_project,
            commands::open_in_finder,
            commands::copy_file_to_clipboard,
            commands::fetch_link_meta,
            watcher::subscribe_watcher,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
