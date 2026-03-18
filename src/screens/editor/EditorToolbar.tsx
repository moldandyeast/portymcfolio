import type { Editor } from "@tiptap/react";
import {
  TextHeading, TextBold, TextItalic, TextStrikethrough,
  Code, CodeBlock, ListUnordered, ListOrdered,
  Slash, Link, Minus,
} from "geist-icons";

interface Props {
  editor: Editor | null;
}

export function EditorToolbar({ editor }: Props) {
  if (!editor) return null;

  const s = 14;

  return (
    <div className="editor-toolbar">
      <div className="toolbar-group">
        <button onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}
          className={editor.isActive("heading", { level: 1 }) ? "active" : ""} title="Heading 1">
          <TextHeading size={s} /> 1
        </button>
        <button onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
          className={editor.isActive("heading", { level: 2 }) ? "active" : ""} title="Heading 2">
          <TextHeading size={s} /> 2
        </button>
        <button onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
          className={editor.isActive("heading", { level: 3 }) ? "active" : ""} title="Heading 3">
          <TextHeading size={s} /> 3
        </button>
      </div>

      <div className="toolbar-sep" />

      <div className="toolbar-group">
        <button onClick={() => editor.chain().focus().toggleBold().run()}
          className={editor.isActive("bold") ? "active" : ""} title="Bold (⌘B)">
          <TextBold size={s} />
        </button>
        <button onClick={() => editor.chain().focus().toggleItalic().run()}
          className={editor.isActive("italic") ? "active" : ""} title="Italic (⌘I)">
          <TextItalic size={s} />
        </button>
        <button onClick={() => editor.chain().focus().toggleStrike().run()}
          className={editor.isActive("strike") ? "active" : ""} title="Strikethrough">
          <TextStrikethrough size={s} />
        </button>
        <button onClick={() => editor.chain().focus().toggleCode().run()}
          className={editor.isActive("code") ? "active" : ""} title="Inline Code">
          <Code size={s} />
        </button>
      </div>

      <div className="toolbar-sep" />

      <div className="toolbar-group">
        <button onClick={() => editor.chain().focus().toggleBulletList().run()}
          className={editor.isActive("bulletList") ? "active" : ""} title="Bullet List">
          <ListUnordered size={s} />
        </button>
        <button onClick={() => editor.chain().focus().toggleOrderedList().run()}
          className={editor.isActive("orderedList") ? "active" : ""} title="Numbered List">
          <ListOrdered size={s} />
        </button>
        <button onClick={() => editor.chain().focus().toggleBlockquote().run()}
          className={editor.isActive("blockquote") ? "active" : ""} title="Quote">
          <Slash size={s} />
        </button>
        <button onClick={() => editor.chain().focus().toggleCodeBlock().run()}
          className={editor.isActive("codeBlock") ? "active" : ""} title="Code Block">
          <CodeBlock size={s} />
        </button>
      </div>

      <div className="toolbar-sep" />

      <div className="toolbar-group">
        <button onClick={() => { const url = window.prompt("URL:"); if (url) editor.chain().focus().setLink({ href: url }).run(); }}
          className={editor.isActive("link") ? "active" : ""} title="Add Link">
          <Link size={s} />
        </button>
        <button onClick={() => editor.chain().focus().setHorizontalRule().run()} title="Horizontal Rule">
          <Minus size={s} />
        </button>
      </div>
    </div>
  );
}
