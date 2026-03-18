import { useEffect, useRef, useCallback, useImperativeHandle, forwardRef } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import type { Editor } from "@tiptap/react";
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

export interface EditorHandle {
  insertFile: (filename: string) => void;
  getEditor: () => Editor | null;
}

// Match both asset:// and https://asset.localhost/ URL formats
const ASSET_URL_RE = /!\[([^\]]*)\]\(((?:asset:\/\/localhost|https?:\/\/asset\.localhost)[^)]+)\)/g;

function resolveImagePaths(md: string, vaultPath: string, projectName: string): string {
  return md.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (_match, alt, src) => {
    if (src.startsWith("http") || src.startsWith("asset:") || src.startsWith("blob:")) return _match;
    const resolved = convertFileSrc(`${vaultPath}/${projectName}/${src}`);
    return `![${alt}](${resolved})`;
  });
}

function unresolveImagePaths(md: string): string {
  return md.replace(ASSET_URL_RE, (_match, alt, src) => {
    const parts = src.split("/");
    const filename = decodeURIComponent(parts[parts.length - 1]);
    return `![${alt}](${filename})`;
  });
}

function getMarkdownSafe(editor: Editor): string {
  try {
    const storage = editor.storage as Record<string, any>;
    if (storage.markdown && typeof storage.markdown.getMarkdown === "function") {
      return storage.markdown.getMarkdown();
    }
  } catch (err) {
    console.error("Failed to get markdown from editor:", err);
  }
  return editor.getText();
}

export const MarkdownEditor = forwardRef<EditorHandle, Props>(function MarkdownEditor(
  { value, onChange, vaultPath, projectName },
  ref
) {
  const isExternalUpdate = useRef(false);
  const editorReady = useRef(false);

  const handleChange = useCallback((md: string) => {
    onChange(unresolveImagePaths(md));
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
      attributes: { class: "tiptap-editor" },
    },
    onCreate: () => {
      editorReady.current = true;
    },
    onUpdate: ({ editor: ed }) => {
      if (isExternalUpdate.current) return;
      handleChange(getMarkdownSafe(ed));
    },
  });

  // Expose insert method to parent
  useImperativeHandle(ref, () => ({
    insertFile(filename: string) {
      if (!editor || !editorReady.current) {
        console.warn("Editor not ready, cannot insert file:", filename);
        return;
      }

      const ext = filename.split(".").pop()?.toLowerCase() || "";
      const isImage = ["png", "jpg", "jpeg", "gif", "svg", "webp"].includes(ext);

      if (isImage) {
        const src = convertFileSrc(`${vaultPath}/${projectName}/${filename}`);
        console.log("Inserting image:", { filename, src });
        editor.chain().focus().setImage({ src, alt: filename }).run();
      } else {
        const isVideo = ["mp4", "mov", "webm"].includes(ext);
        const prefix = isVideo ? "▶" : "📎";
        console.log("Inserting file link:", filename);
        editor.chain().focus().insertContent(`\n[${prefix} ${filename}](${filename})\n`).run();
      }
    },
    getEditor() { return editor; },
  }), [editor, vaultPath, projectName]);

  // Sync external value changes
  useEffect(() => {
    if (!editor || !editorReady.current) return;
    const current = unresolveImagePaths(getMarkdownSafe(editor));
    if (current !== value) {
      isExternalUpdate.current = true;
      editor.commands.setContent(resolveImagePaths(value, vaultPath, projectName));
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
});
