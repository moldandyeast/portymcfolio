import { useEffect, useRef, useCallback } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";
import Link from "@tiptap/extension-link";
import Placeholder from "@tiptap/extension-placeholder";
import { Markdown } from "tiptap-markdown";
import { convertFileSrc } from "@tauri-apps/api/core";
import { EditorToolbar } from "./EditorToolbar";

interface Props {
  value: string;
  onChange: (value: string) => void;
  vaultPath: string;
  projectName: string;
}

// Convert relative image paths to asset:// URLs for display in editor
function resolveImagePaths(md: string, vaultPath: string, projectName: string): string {
  return md.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (_match, alt, src) => {
    if (src.startsWith("http") || src.startsWith("asset:") || src.startsWith("blob:")) return _match;
    const resolved = convertFileSrc(`${vaultPath}/${projectName}/${src}`);
    return `![${alt}](${resolved})`;
  });
}

// Convert asset:// URLs back to relative filenames for storage
function unresolveImagePaths(md: string): string {
  return md.replace(/!\[([^\]]*)\]\((https?:\/\/asset\.localhost\/[^)]+)\)/g, (_match, alt, src) => {
    // Extract filename from asset URL
    const parts = src.split("/");
    const filename = decodeURIComponent(parts[parts.length - 1]);
    return `![${alt}](${filename})`;
  });
}

export function MarkdownEditor({ value, onChange, vaultPath, projectName }: Props) {
  const isExternalUpdate = useRef(false);
  const vaultPathRef = useRef(vaultPath);
  const projectNameRef = useRef(projectName);
  vaultPathRef.current = vaultPath;
  projectNameRef.current = projectName;

  const handleChange = useCallback((md: string) => {
    const cleaned = unresolveImagePaths(md);
    onChange(cleaned);
  }, [onChange]);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
        codeBlock: { HTMLAttributes: { class: "code-block" } },
      }),
      Image.configure({
        inline: false,
        allowBase64: false,
        HTMLAttributes: { class: "editor-image" },
      }),
      Link.configure({
        openOnClick: false,
        HTMLAttributes: { class: "editor-link" },
      }),
      Placeholder.configure({
        placeholder: "Start writing...",
      }),
      Markdown.configure({
        html: true,
        transformPastedText: true,
        transformCopiedText: true,
      }),
    ],
    content: resolveImagePaths(value, vaultPath, projectName),
    editorProps: {
      attributes: {
        class: "tiptap-editor",
      },
      handleDrop: (view, event) => {
        const fileName = event.dataTransfer?.getData("application/x-designvault-file");
        if (fileName) {
          event.preventDefault();
          const ext = fileName.split(".").pop()?.toLowerCase() || "";
          const isImage = ["png", "jpg", "jpeg", "gif", "svg", "webp"].includes(ext);
          const isVideo = ["mp4", "mov", "webm"].includes(ext);
          const pos = view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos;
          if (pos !== undefined) {
            if (isImage) {
              const src = convertFileSrc(`${vaultPathRef.current}/${projectNameRef.current}/${fileName}`);
              const node = view.state.schema.nodes.image.create({ src, alt: fileName });
              view.dispatch(view.state.tr.insert(pos, node));
            } else if (isVideo) {
              // Insert as a markdown video link
              const text = `\n[▶ ${fileName}](${fileName})\n`;
              view.dispatch(view.state.tr.insertText(text, pos));
            } else {
              const text = `\n[📎 ${fileName}](${fileName})\n`;
              view.dispatch(view.state.tr.insertText(text, pos));
            }
          }
          return true;
        }
        return false;
      },
    },
    onUpdate: ({ editor: ed }) => {
      if (isExternalUpdate.current) return;
      const md = (ed.storage as any).markdown.getMarkdown();
      handleChange(md);
    },
  });

  // Sync external value changes (e.g. initial load)
  useEffect(() => {
    if (!editor) return;
    const current = unresolveImagePaths((editor.storage as any).markdown.getMarkdown());
    if (current !== value) {
      isExternalUpdate.current = true;
      const resolved = resolveImagePaths(value, vaultPath, projectName);
      editor.commands.setContent(resolved);
      isExternalUpdate.current = false;
    }
  }, [value, editor, vaultPath, projectName]);

  return (
    <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>
      <EditorToolbar editor={editor} />
      <div
        style={{ flex: 1, overflow: "auto", background: "#1a1a1a" }}
        onClick={() => editor?.commands.focus()}
      >
        <EditorContent editor={editor} />
      </div>
    </div>
  );
}
