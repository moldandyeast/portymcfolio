import { useRef, useEffect } from "react";
import { EditorView, keymap, placeholder as cmPlaceholder } from "@codemirror/view";
import { EditorState } from "@codemirror/state";
import { markdown } from "@codemirror/lang-markdown";
import { defaultKeymap, history, historyKeymap } from "@codemirror/commands";
import { bracketMatching } from "@codemirror/language";

const darkTheme = EditorView.theme({
  "&": {
    backgroundColor: "#1a1a1a",
    color: "#e0e0e0",
    fontSize: "14px",
    fontFamily: "'SF Mono', 'JetBrains Mono', 'Fira Code', monospace",
  },
  ".cm-content": {
    maxWidth: "680px",
    margin: "0 auto",
    padding: "24px 0",
    lineHeight: "1.7",
    caretColor: "#4a9eff",
  },
  ".cm-cursor": { borderLeftColor: "#4a9eff" },
  ".cm-selectionBackground": { backgroundColor: "#264f78 !important" },
  "&.cm-focused .cm-selectionBackground": { backgroundColor: "#264f78 !important" },
  ".cm-gutters": { display: "none" },
  ".cm-activeLine": { backgroundColor: "#1e1e1e" },
  ".cm-scroller": { overflow: "auto" },
  "&.cm-focused": { outline: "none" },
}, { dark: true });

interface Props {
  value: string;
  onChange: (value: string) => void;
}

export function MarkdownEditor({ value, onChange }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    if (!containerRef.current) return;

    const state = EditorState.create({
      doc: value,
      extensions: [
        markdown(),
        history(),
        bracketMatching(),
        keymap.of([...defaultKeymap, ...historyKeymap]),
        darkTheme,
        cmPlaceholder("Start writing..."),
        EditorView.lineWrapping,
        EditorView.updateListener.of((update) => {
          if (update.docChanged) {
            onChangeRef.current(update.state.doc.toString());
          }
        }),
      ],
    });

    const view = new EditorView({ state, parent: containerRef.current });
    viewRef.current = view;

    return () => { view.destroy(); viewRef.current = null; };
    // Only create once
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Handle external value changes (e.g., initial load)
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const currentDoc = view.state.doc.toString();
    if (currentDoc !== value) {
      view.dispatch({
        changes: { from: 0, to: currentDoc.length, insert: value },
      });
    }
  }, [value]);

  return <div ref={containerRef} className="flex-1 overflow-auto" />;
}
