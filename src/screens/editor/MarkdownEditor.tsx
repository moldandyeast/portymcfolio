import { useEffect, useRef, useCallback, useImperativeHandle, forwardRef } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import type { Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";
import Link from "@tiptap/extension-link";
import Placeholder from "@tiptap/extension-placeholder";
import { Markdown } from "tiptap-markdown";
import { getFileUrl } from "../../hooks/useFileUrl";
import { EditorToolbar } from "./EditorToolbar";

interface Props {
  value: string;
  onChange: (value: string) => void;
  vaultPath: string;
  projectName: string;
}

export interface EditorHandle {
  insertFile: (filename: string) => Promise<void> | void;
  getEditor: () => Editor | null;
}

// Data URLs start with data: — strip them back to filenames when saving
const DATA_URL_RE = /!\[([^\]]*)\]\((data:[^)]+)\)/g;

// We store a mapping of filename -> data URL for the editor session
const resolvedUrls = new Map<string, string>();

async function resolveImagePathsAsync(md: string, vaultPath: string, projectName: string): Promise<string> {
  const imgRe = /!\[([^\]]*)\]\(([^)]+)\)/g;
  const filenames: string[] = [];
  let match;
  while ((match = imgRe.exec(md)) !== null) {
    const src = match[2];
    if (!src.startsWith("http") && !src.startsWith("data:") && !src.startsWith("blob:")) {
      filenames.push(src);
    }
  }

  // Load all file URLs
  await Promise.all(
    filenames.map(async (name) => {
      if (!resolvedUrls.has(name)) {
        try {
          const url = await getFileUrl(vaultPath, projectName, name);
          resolvedUrls.set(name, url);
        } catch { /* ignore */ }
      }
    })
  );

  return md.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (_m, alt, src) => {
    if (src.startsWith("http") || src.startsWith("data:") || src.startsWith("blob:")) return _m;
    const resolved = resolvedUrls.get(src);
    return resolved ? `![${alt}](${resolved})` : _m;
  });
}

function unresolveImagePaths(md: string): string {
  // Find data URLs and map them back to filenames
  return md.replace(DATA_URL_RE, (_match, alt, _src) => {
    // The alt text is the filename
    const filename = alt || "image";
    return `![${filename}](${filename})`;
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
    content: value, // will be resolved async in useEffect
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
    async insertFile(filename: string) {
      if (!editor || !editorReady.current) {
        console.warn("Editor not ready, cannot insert file:", filename);
        return;
      }

      const ext = filename.split(".").pop()?.toLowerCase() || "";
      const isImage = ["png", "jpg", "jpeg", "gif", "svg", "webp"].includes(ext);

      if (isImage) {
        try {
          const src = await getFileUrl(vaultPath, projectName, filename);
          resolvedUrls.set(filename, src);
          console.log("Inserting image:", filename);
          editor.chain().focus().setImage({ src, alt: filename }).run();
        } catch (err) {
          console.error("Failed to load image for insert:", err);
          editor.chain().focus().insertContent(`![${filename}](${filename})`).run();
        }
      } else {
        const isVideo = ["mp4", "mov", "webm"].includes(ext);
        const prefix = isVideo ? "▶" : "📎";
        editor.chain().focus().insertContent(`[${prefix} ${filename}](${filename})`).run();
      }
    },
    getEditor() { return editor; },
  }), [editor, vaultPath, projectName]);

  // Resolve images on mount and when value changes externally
  useEffect(() => {
    if (!editor || !editorReady.current) return;

    resolveImagePathsAsync(value, vaultPath, projectName).then((resolved) => {
      const current = unresolveImagePaths(getMarkdownSafe(editor));
      if (current !== value) {
        isExternalUpdate.current = true;
        editor.commands.setContent(resolved);
        isExternalUpdate.current = false;
      }
    });
  }, [value, editor, vaultPath, projectName]);

  return (
    <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>
      <EditorToolbar editor={editor} />
      <div
        style={{ flex: 1, overflow: "auto", background: "var(--bg)" }}
        onClick={() => editor?.commands.focus()}
      >
        <EditorContent editor={editor} />
      </div>
    </div>
  );
});
