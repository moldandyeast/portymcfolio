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

function resolveImagePaths(md: string, vaultPath: string, projectName: string): string {
  return md.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (_match, alt, src) => {
    if (src.startsWith("http") || src.startsWith("asset:") || src.startsWith("blob:")) return _match;
    const resolved = convertFileSrc(`${vaultPath}/${projectName}/${src}`);
    return `![${alt}](${resolved})`;
  });
}

function unresolveImagePaths(md: string): string {
  return md.replace(/!\[([^\]]*)\]\((https?:\/\/asset\.localhost\/[^)]+)\)/g, (_match, alt, src) => {
    const parts = src.split("/");
    const filename = decodeURIComponent(parts[parts.length - 1]);
    return `![${alt}](${filename})`;
  });
}

export function MarkdownEditor({ value, onChange, vaultPath, projectName }: Props) {
  const isExternalUpdate = useRef(false);
  const containerRef = useRef<HTMLDivElement>(null);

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
      attributes: {
        class: "tiptap-editor",
      },
    },
    onUpdate: ({ editor: ed }) => {
      if (isExternalUpdate.current) return;
      const md = (ed.storage as any).markdown.getMarkdown();
      handleChange(md);
    },
  });

  // Sync external value changes
  useEffect(() => {
    if (!editor) return;
    const current = unresolveImagePaths((editor.storage as any).markdown.getMarkdown());
    if (current !== value) {
      isExternalUpdate.current = true;
      editor.commands.setContent(resolveImagePaths(value, vaultPath, projectName));
      isExternalUpdate.current = false;
    }
  }, [value, editor, vaultPath, projectName]);

  // Handle file drops from the file panel onto the editor container
  useEffect(() => {
    const el = containerRef.current;
    if (!el || !editor) return;

    function handleDragOver(e: DragEvent) {
      if (e.dataTransfer?.types.includes("application/x-designvault-file")) {
        e.preventDefault();
        e.stopPropagation();
        if (e.dataTransfer) e.dataTransfer.dropEffect = "copy";
      }
    }

    function handleDrop(e: DragEvent) {
      const fileName = e.dataTransfer?.getData("application/x-designvault-file");
      if (!fileName || !editor) return;

      e.preventDefault();
      e.stopPropagation();

      const ext = fileName.split(".").pop()?.toLowerCase() || "";
      const isImage = ["png", "jpg", "jpeg", "gif", "svg", "webp"].includes(ext);

      if (isImage) {
        const src = convertFileSrc(`${vaultPath}/${projectName}/${fileName}`);
        editor.chain().focus().setImage({ src, alt: fileName }).run();
      } else {
        const isVideo = ["mp4", "mov", "webm"].includes(ext);
        const prefix = isVideo ? "▶" : "📎";
        editor.chain().focus().insertContent(`[${prefix} ${fileName}](${fileName})`).run();
      }
    }

    el.addEventListener("dragover", handleDragOver);
    el.addEventListener("drop", handleDrop);
    return () => {
      el.removeEventListener("dragover", handleDragOver);
      el.removeEventListener("drop", handleDrop);
    };
  }, [editor, vaultPath, projectName]);

  return (
    <div ref={containerRef} style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>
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
