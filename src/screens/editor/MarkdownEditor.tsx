import { useEffect, useRef, useCallback, useImperativeHandle, forwardRef } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import type { Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";
import Link from "@tiptap/extension-link";
import Placeholder from "@tiptap/extension-placeholder";
import { Markdown } from "tiptap-markdown";
import { resolveLocalSrc, stripAssetUrls } from "../../utils/media";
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

// Synchronously resolve all image paths in markdown for editor display
function resolveForEditor(md: string, vaultPath: string, projectName: string): string {
  return md.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (_m, alt, src) => {
    const resolved = resolveLocalSrc(src, vaultPath, projectName);
    return `![${alt}](${resolved})`;
  });
}

function getMarkdownSafe(editor: Editor): string {
  try {
    const s = editor.storage as Record<string, any>;
    if (s.markdown?.getMarkdown) return s.markdown.getMarkdown();
  } catch {}
  return editor.getText();
}

export const MarkdownEditor = forwardRef<EditorHandle, Props>(function MarkdownEditor(
  { value, onChange, vaultPath, projectName }, ref
) {
  const skip = useRef(false);
  const ready = useRef(false);

  const handleChange = useCallback((md: string) => {
    onChange(stripAssetUrls(md));
  }, [onChange]);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({ heading: { levels: [1, 2, 3] } }),
      Image.configure({ inline: false, HTMLAttributes: { class: "editor-image" } }),
      Link.configure({ openOnClick: false }),
      Placeholder.configure({ placeholder: "Start writing..." }),
      Markdown.configure({ html: true, transformPastedText: true, transformCopiedText: true }),
    ],
    content: resolveForEditor(value, vaultPath, projectName),
    editorProps: { attributes: { class: "tiptap-editor" } },
    onCreate: () => { ready.current = true; },
    onUpdate: ({ editor: ed }) => {
      if (skip.current) return;
      handleChange(getMarkdownSafe(ed));
    },
  });

  useImperativeHandle(ref, () => ({
    insertFile(filename: string) {
      if (!editor || !ready.current) return;
      const ext = filename.split(".").pop()?.toLowerCase() || "";
      const isImage = ["png", "jpg", "jpeg", "gif", "svg", "webp"].includes(ext);
      if (isImage) {
        const src = resolveLocalSrc(filename, vaultPath, projectName);
        editor.chain().focus().setImage({ src, alt: filename }).run();
      } else {
        const isVideo = ["mp4", "mov", "webm"].includes(ext);
        const prefix = isVideo ? "▶" : "📎";
        editor.chain().focus().insertContent(`[${prefix} ${filename}](${filename})`).run();
      }
    },
    getEditor() { return editor; },
  }), [editor, vaultPath, projectName]);

  useEffect(() => {
    if (!editor || !ready.current) return;
    const current = stripAssetUrls(getMarkdownSafe(editor));
    if (current !== value) {
      skip.current = true;
      editor.commands.setContent(resolveForEditor(value, vaultPath, projectName));
      skip.current = false;
    }
  }, [value, editor, vaultPath, projectName]);

  return (
    <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>
      <EditorToolbar editor={editor} />
      <div style={{ flex: 1, overflow: "auto", background: "var(--bg)" }} onClick={() => editor?.commands.focus()}>
        <EditorContent editor={editor} />
      </div>
    </div>
  );
});
