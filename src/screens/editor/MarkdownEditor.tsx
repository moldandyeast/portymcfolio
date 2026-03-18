import { useEffect, useRef } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";
import Link from "@tiptap/extension-link";
import Placeholder from "@tiptap/extension-placeholder";
import { Markdown } from "tiptap-markdown";
import { convertFileSrc } from "@tauri-apps/api/core";

interface Props {
  value: string;
  onChange: (value: string) => void;
  vaultPath: string;
  projectName: string;
  onFileDrop?: (filename: string) => void;
}

export function MarkdownEditor({ value, onChange, vaultPath, projectName }: Props) {
  const isExternalUpdate = useRef(false);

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
    content: value,
    editorProps: {
      attributes: {
        class: "tiptap-editor",
      },
      handleDrop: (view, event) => {
        const files = event.dataTransfer?.files;
        if (files && files.length > 0) {
          event.preventDefault();
          // Handle dropped files — insert image references
          for (let i = 0; i < files.length; i++) {
            const file = files[i];
            if (file.type.startsWith("image/")) {
              const src = convertFileSrc(`${vaultPath}/${projectName}/${file.name}`);
              const pos = view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos;
              if (pos !== undefined) {
                const node = view.state.schema.nodes.image.create({ src, alt: file.name });
                const tr = view.state.tr.insert(pos, node);
                view.dispatch(tr);
              }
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
      onChange(md);
    },
  });

  // Sync external value changes
  useEffect(() => {
    if (!editor) return;
    const current = (editor.storage as any).markdown.getMarkdown();
    if (current !== value) {
      isExternalUpdate.current = true;
      editor.commands.setContent(value);
      isExternalUpdate.current = false;
    }
  }, [value, editor]);

  return (
    <div
      style={{ flex: 1, overflow: "auto", background: "#1a1a1a" }}
      onClick={() => editor?.commands.focus()}
    >
      <EditorContent editor={editor} />
    </div>
  );
}

// Helper: insert a file reference into the editor from the file panel
export function insertFileReference(
  editor: ReturnType<typeof useEditor>,
  filename: string,
  vaultPath: string,
  projectName: string,
) {
  if (!editor) return;
  const ext = filename.split(".").pop()?.toLowerCase() || "";
  const isImage = ["png", "jpg", "jpeg", "gif", "svg", "webp"].includes(ext);
  if (isImage) {
    const src = convertFileSrc(`${vaultPath}/${projectName}/${filename}`);
    editor.chain().focus().setImage({ src, alt: filename }).run();
  } else {
    // Insert as a markdown link
    editor.chain().focus().insertContent(`[${filename}](${filename})`).run();
  }
}
