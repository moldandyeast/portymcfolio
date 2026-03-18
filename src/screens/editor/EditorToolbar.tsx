import type { Editor } from "@tiptap/react";
import { IconHeading, IconBold, IconItalic, IconStrikethrough, IconCode, IconCodeBlock, IconList, IconListOrdered, IconQuote, IconLink, IconMinus } from "../../components/Icons";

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
          className={editor.isActive("heading", { level: 1 }) ? "active" : ""} title="Heading 1"><IconHeading size={s} /> 1</button>
        <button onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
          className={editor.isActive("heading", { level: 2 }) ? "active" : ""} title="Heading 2"><IconHeading size={s} /> 2</button>
        <button onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
          className={editor.isActive("heading", { level: 3 }) ? "active" : ""} title="Heading 3"><IconHeading size={s} /> 3</button>
      </div>
      <div className="toolbar-sep" />
      <div className="toolbar-group">
        <button onClick={() => editor.chain().focus().toggleBold().run()}
          className={editor.isActive("bold") ? "active" : ""} title="Bold"><IconBold size={s} /></button>
        <button onClick={() => editor.chain().focus().toggleItalic().run()}
          className={editor.isActive("italic") ? "active" : ""} title="Italic"><IconItalic size={s} /></button>
        <button onClick={() => editor.chain().focus().toggleStrike().run()}
          className={editor.isActive("strike") ? "active" : ""} title="Strikethrough"><IconStrikethrough size={s} /></button>
        <button onClick={() => editor.chain().focus().toggleCode().run()}
          className={editor.isActive("code") ? "active" : ""} title="Code"><IconCode size={s} /></button>
      </div>
      <div className="toolbar-sep" />
      <div className="toolbar-group">
        <button onClick={() => editor.chain().focus().toggleBulletList().run()}
          className={editor.isActive("bulletList") ? "active" : ""} title="Bullet List"><IconList size={s} /></button>
        <button onClick={() => editor.chain().focus().toggleOrderedList().run()}
          className={editor.isActive("orderedList") ? "active" : ""} title="Numbered List"><IconListOrdered size={s} /></button>
        <button onClick={() => editor.chain().focus().toggleBlockquote().run()}
          className={editor.isActive("blockquote") ? "active" : ""} title="Quote"><IconQuote size={s} /></button>
        <button onClick={() => editor.chain().focus().toggleCodeBlock().run()}
          className={editor.isActive("codeBlock") ? "active" : ""} title="Code Block"><IconCodeBlock size={s} /></button>
      </div>
      <div className="toolbar-sep" />
      <div className="toolbar-group">
        <button onClick={() => { const url = window.prompt("URL:"); if (url) editor.chain().focus().setLink({ href: url }).run(); }}
          className={editor.isActive("link") ? "active" : ""} title="Link"><IconLink size={s} /></button>
        <button onClick={() => editor.chain().focus().setHorizontalRule().run()} title="Rule"><IconMinus size={s} /></button>
      </div>
    </div>
  );
}
