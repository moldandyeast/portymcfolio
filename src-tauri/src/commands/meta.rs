use reqwest::Url;

use crate::types::LinkMeta;

#[tauri::command]
pub async fn fetch_link_meta(url: String) -> Result<LinkMeta, String> {
    if !url.starts_with("http://") && !url.starts_with("https://") {
        return Err(format!("Invalid URL scheme: only http and https are allowed"));
    }
    let result = tokio::task::spawn_blocking(move || fetch_meta_blocking(&url))
        .await
        .map_err(|e| format!("Task join error: {}", e))?;
    Ok(result)
}

fn fetch_meta_blocking(url: &str) -> LinkMeta {
    let client = reqwest::blocking::Client::builder()
        .timeout(std::time::Duration::from_secs(5))
        .build();

    let client = match client {
        Ok(c) => c,
        Err(_) => {
            return LinkMeta {
                url: url.to_string(),
                title: None,
                description: None,
                image: None,
                favicon: None,
            }
        }
    };

    let response = match client.get(url).header("User-Agent", "PortyMcFolio/0.1").send() {
        Ok(r) => r,
        Err(_) => {
            return LinkMeta {
                url: url.to_string(),
                title: None,
                description: None,
                image: None,
                favicon: None,
            }
        }
    };

    let html = match response.text() {
        Ok(t) => t,
        Err(_) => {
            return LinkMeta {
                url: url.to_string(),
                title: None,
                description: None,
                image: None,
                favicon: None,
            }
        }
    };

    let document = scraper::Html::parse_document(&html);

    let title = extract_meta(&document, "og:title")
        .or_else(|| extract_meta(&document, "twitter:title"))
        .or_else(|| extract_title(&document));

    let description = extract_meta(&document, "og:description")
        .or_else(|| extract_meta(&document, "twitter:description"))
        .or_else(|| extract_meta_name(&document, "description"));

    let image = extract_meta(&document, "og:image")
        .or_else(|| extract_meta(&document, "twitter:image"));

    let favicon = extract_favicon(&document, url);

    LinkMeta {
        url: url.to_string(),
        title,
        description,
        image,
        favicon,
    }
}

fn extract_meta(document: &scraper::Html, property: &str) -> Option<String> {
    let selector_str = format!("meta[property=\"{}\"]", property);
    let selector = scraper::Selector::parse(&selector_str).ok()?;
    document
        .select(&selector)
        .next()
        .and_then(|el| el.value().attr("content"))
        .map(|s| s.to_string())
}

fn extract_meta_name(document: &scraper::Html, name: &str) -> Option<String> {
    let selector_str = format!("meta[name=\"{}\"]", name);
    let selector = scraper::Selector::parse(&selector_str).ok()?;
    document
        .select(&selector)
        .next()
        .and_then(|el| el.value().attr("content"))
        .map(|s| s.to_string())
}

fn extract_title(document: &scraper::Html) -> Option<String> {
    let selector = scraper::Selector::parse("title").ok()?;
    document
        .select(&selector)
        .next()
        .map(|el| el.text().collect::<String>())
}

fn extract_favicon(document: &scraper::Html, base_url: &str) -> Option<String> {
    let selector = scraper::Selector::parse("link[rel~=\"icon\"]").ok()?;
    let href = document
        .select(&selector)
        .next()
        .and_then(|el| el.value().attr("href"))
        .map(|s| s.to_string());

    match href {
        Some(h) if h.starts_with("http") => Some(h),
        Some(h) => {
            // Try to resolve relative URL
            if let Ok(base) = Url::parse(base_url) {
                base.join(&h).ok().map(|u: Url| u.to_string())
            } else {
                Some(h)
            }
        }
        None => {
            // Default to /favicon.ico
            if let Ok(base) = Url::parse(base_url) {
                base.join("/favicon.ico").ok().map(|u: Url| u.to_string())
            } else {
                None
            }
        }
    }
}
