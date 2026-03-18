import { useEffect, useRef } from "react";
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
        // Handle file drops from the file panel
        const fileName = event.dataTransfer?.getData("application/x-designvault-file");
        if (fileName) {
          event.preventDefault();
          const ext = fileName.split(".").pop()?.toLowerCase() || "";
          const isImage = ["png", "jpg", "jpeg", "gif", "svg", "webp"].includes(ext);
          const pos = view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos;
          if (pos !== undefined) {
            if (isImage) {
              const src = convertFileSrc(`${vaultPath}/${projectName}/${fileName}`);
              const node = view.state.schema.nodes.image.create({ src, alt: fileName });
              view.dispatch(view.state.tr.insert(pos, node));
            } else {
              const text = `[${fileName}](${fileName})`;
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
      onChange(md);
    },
  });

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
