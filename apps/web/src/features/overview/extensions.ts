import { paragraphStyle, textStyle } from "./typography";
import { Deletion, Insertion } from "../editor/tracked";
import { Node, Extension, Mark } from "@tiptap/core";
import Document from "@tiptap/extension-document";
import Paragraph from "@tiptap/extension-paragraph";
import Text from "@tiptap/extension-text";
import Bold from "@tiptap/extension-bold";
import Italic from "@tiptap/extension-italic";
import Strike from "@tiptap/extension-strike";
import Underline from "@tiptap/extension-underline";
import Heading from "@tiptap/extension-heading";
import Blockquote from "@tiptap/extension-blockquote";
import HardBreak from "@tiptap/extension-hard-break";
import HorizontalRule from "@tiptap/extension-horizontal-rule";
import Code from "@tiptap/extension-code";
import CodeBlock from "@tiptap/extension-code-block";
import Link from "@tiptap/extension-link";
import Highlight from "@tiptap/extension-highlight";
import Subscript from "@tiptap/extension-subscript";
import Superscript from "@tiptap/extension-superscript";
import TextAlign from "@tiptap/extension-text-align";
import Typography from "@tiptap/extension-typography";
import Image from "@tiptap/extension-image";
import UniqueID from "@tiptap/extension-unique-id";
import Mention from "@tiptap/extension-mention";
import Mathematics from "@tiptap/extension-mathematics";
import SearchAndReplace from "@sereneinserenade/tiptap-search-and-replace";
import { undo, redo, history } from "@tiptap/pm/history";
import { gapCursor } from "@tiptap/pm/gapcursor";
import { dropCursor } from "@tiptap/pm/dropcursor";
import { tableEditing } from "@tiptap/pm/tables";
import { Plugin } from "@tiptap/pm/state";
import { Fragment, Slice, type Node as DocumentNode } from "@tiptap/pm/model";
import {
  fieldFrom,
  formatField,
  fieldKey,
  fieldNode,
  type LegalField,
} from "./legal-fields";
const historyKeys = Extension.create({
  name: "localHistory",
  addProseMirrorPlugins: () => [history(), dropCursor(), gapCursor()],
  addKeyboardShortcuts() {
    return {
      "Mod-z": () => undo(this.editor.state, this.editor.view.dispatch),
      "Mod-y": () => redo(this.editor.state, this.editor.view.dispatch),
      "Mod-Shift-z": () => redo(this.editor.state, this.editor.view.dispatch),
    };
  },
});
function list(name: string, tag: string) {
  return Node.create({
    name,
    group: "block",
    content: "listItem+",
    parseHTML: () => [{ tag }],
    renderHTML: () => [tag, 0],
  });
}
const item = Node.create({
  name: "listItem",
  content: "paragraph block*",
  parseHTML: () => [{ tag: "li" }],
  renderHTML: () => ["li", 0],
  addKeyboardShortcuts() {
    return {
      Enter: () => this.editor.commands.splitListItem(this.name),
      Tab: () => this.editor.commands.sinkListItem(this.name),
      "Shift-Tab": () => this.editor.commands.liftListItem(this.name),
    };
  },
});
const table = Node.create({
  name: "table",
  group: "block",
  content: "tableRow+",
  isolating: true,
  parseHTML: () => [{ tag: "table" }],
  renderHTML: () => ["table", ["tbody", 0]],
  addProseMirrorPlugins: () => [tableEditing()],
});
const tr = Node.create({
  name: "tableRow",
  content: "tableCell+",
  parseHTML: () => [{ tag: "tr" }],
  renderHTML: () => ["tr", 0],
});
const cell = Node.create({
  name: "tableCell",
  content: "block+",
  isolating: true,
  addAttributes() {
    return {
      colspan: { default: 1 },
      rowspan: { default: 1 },
      colwidth: { default: null },
    };
  },
  parseHTML: () => [{ tag: "td" }, { tag: "th" }],
  renderHTML: ({ HTMLAttributes }) => ["td", HTMLAttributes, 0],
});
const roles = Extension.create({
  name: "gridRoles",
  extendNodeSchema(n) {
    const tableRole = (
      { table: "table", tableRow: "row", tableCell: "cell" } as Record<
        string,
        string
      >
    )[n.name];
    return tableRole ? { tableRole } : {};
  },
});
const pageBreak = Node.create({
  name: "pageBreak",
  group: "block",
  atom: true,
  parseHTML: () => [{ tag: "hr[data-page]" }],
  renderHTML: () => ["hr", { "data-page": "true" }],
});
const typography = Mark.create({
  name: "legalStyle",
  addAttributes() {
    return Object.fromEntries(
      (["fontFamily", "fontSize", "color"] as const).map((name) => [
        name,
        {
          default: null,
          parseHTML: (element: HTMLElement) =>
            textStyle({
              [name]: element.getAttribute("data-" + name.toLowerCase()),
            })[name] ?? null,
          renderHTML: (attrs: Record<string, string>) => {
            const value = textStyle(attrs)[name];
            return value
              ? {
                  ["data-" + name.toLowerCase()]: value,
                  style:
                    name.replace(/[A-Z]/g, (s) => "-" + s.toLowerCase()) +
                    ":" +
                    value,
                }
              : {};
          },
        },
      ]),
    );
  },
  parseHTML: () => [{ tag: "span[data-format]" }],
  renderHTML: ({ HTMLAttributes }) => [
    "span",
    { "data-format": "true", ...HTMLAttributes },
    0,
  ],
});
const paragraphSpacing = Extension.create({
  name: "paragraphSpacing",
  addGlobalAttributes() {
    return [
      {
        types: ["paragraph", "heading"],
        attributes: {
          spacing: {
            default: null,
            parseHTML: (el) =>
              paragraphStyle({ spacing: el.style.lineHeight }).lineHeight ??
              null,
            renderHTML: (a) => {
              const { lineHeight } = paragraphStyle(a);
              return lineHeight ? { style: "line-height:" + lineHeight } : {};
            },
          },
          indent: {
            default: null,
            parseHTML: (el) => {
              const indent = Number(el.style.marginLeft.replace(/em$/, ""));
              return paragraphStyle({ indent }).marginLeft ? indent : null;
            },
            renderHTML: (a) => {
              const { marginLeft } = paragraphStyle(a);
              return marginLeft ? { style: "margin-left:" + marginLeft } : {};
            },
          },
        },
      },
    ];
  },
});
export const referenceTypes = [
  "legalCitation",
  "caseReference",
  "documentReference",
  "clause",
  "templateVariable",
  "signature",
  "footnote",
  "crossReference",
];
function reference(name: string) {
  const variable = name === "templateVariable";
  function label(attrs: Record<string, unknown>) {
    if (!variable) return String(attrs.label || "");
    const field = fieldFrom(attrs);
    return formatField(field) || "{{" + field.name + "}}";
  }
  return Node.create({
    name,
    inline: true,
    group: "inline",
    atom: true,
    addAttributes: () => ({
      label: { default: "", parseHTML: (el: HTMLElement) => el.textContent },
      ref: {
        default: "",
        parseHTML: (el: HTMLElement) => el.dataset.ref || "",
      },
      ...(variable
        ? {
            field: {
              default: null,
              parseHTML: (el: HTMLElement) => {
                try {
                  return fieldFrom({
                    field: JSON.parse(el.dataset.field || "null"),
                    label: el.textContent,
                  });
                } catch {
                  return null;
                }
              },
            },
          }
        : {}),
    }),
    parseHTML: () => [{ tag: 'span[data-reference="' + name + '"]' }],
    renderHTML: ({ node }) => [
      "span",
      {
        "data-reference": name,
        "data-ref": node.attrs.ref,
        ...(variable
          ? {
              "data-field": JSON.stringify({
                ...fieldFrom(node.attrs),
                value: "",
              }),
              "data-pending": String(!formatField(fieldFrom(node.attrs))),
            }
          : {}),
      },
      label(node.attrs),
    ],
    renderText: ({ node }) => label(node.attrs),
  });
}
// Typed values belong to a document, not to the clipboard. Reuse only
// destination fields; anything else must be completed before publication.
function portableFields(slice: Slice, destination?: DocumentNode) {
  const fields = new Map<string, LegalField>();
  destination?.descendants((node) => {
    if (node.type.name === "templateVariable") {
      const existing = fieldFrom(node.attrs);
      fields.set(fieldKey(existing.name), existing);
    }
  });
  function rewrite(fragment: Fragment): Fragment {
    const nodes: DocumentNode[] = [];
    fragment.forEach((node) => {
      if (node.type.name === "templateVariable") {
        const source = fieldFrom(node.attrs);
        const field = fields.get(fieldKey(source.name)) || {
          ...source,
          value: "",
        };
        nodes.push(node.type.create(fieldNode(field).attrs, null, node.marks));
      } else nodes.push(node.isLeaf ? node : node.copy(rewrite(node.content)));
    });
    return Fragment.fromArray(nodes);
  }
  return new Slice(rewrite(slice.content), slice.openStart, slice.openEnd);
}
const fieldClipboard = Extension.create({
  name: "fieldClipboard",
  addProseMirrorPlugins() {
    return [
      new Plugin({
        props: {
          transformCopied: (slice) => portableFields(slice),
          transformPasted: (slice, view) =>
            portableFields(slice, view.state.doc),
        },
      }),
    ];
  },
});
// Keep the local demo from fetching third-party pixels embedded in pasted documents.
const localMedia = Extension.create({
  name: "localMedia",
  addProseMirrorPlugins() {
    return [
      new Plugin({
        filterTransaction(tx) {
          let ok = true;
          if (tx.docChanged)
            tx.doc.descendants((n) => {
              if (
                n.type.name === "image" &&
                !/^data:image\/(png|jpeg|webp);base64,/.test(n.attrs.src)
              )
                ok = false;
            });
          return ok;
        },
      }),
    ];
  },
});
// Use the same rule for typing, pasting, reopening and manual insertion.
export function documentUrl(value: string) {
  if (
    typeof value !== "string" ||
    !/^https:\/\/[^/?#]/i.test(value) ||
    /[\\\s]|%(?![\da-f]{2})/i.test(value) ||
    /@/.test(value.split(/[/?#]/)[2])
  )
    return false;
  try {
    const url = new URL(value);
    return !!url.hostname && !url.username && !url.password;
  } catch {
    return false;
  }
}
export const extensions = [
  Document,
  Paragraph,
  Text,
  Bold,
  Italic,
  Strike,
  Underline,
  Heading,
  Blockquote,
  HardBreak,
  HorizontalRule,
  Code,
  CodeBlock,
  Link.configure({
    openOnClick: false,
    defaultProtocol: "https",
    isAllowedUri: documentUrl,
    HTMLAttributes: { target: "_blank", rel: "noopener noreferrer" },
  }),
  Highlight.configure({ multicolor: true }),
  Subscript,
  Superscript,
  TextAlign.configure({ types: ["heading", "paragraph"] }),
  Typography,
  Image.configure({ allowBase64: true, resize: { enabled: true } }),
  UniqueID.configure({ types: ["paragraph", "heading"] }),
  Mention,
  Mathematics.configure({
    katexOptions: { throwOnError: false, trust: false },
  }),
  SearchAndReplace.configure({ disableRegex: true, searchResultClass: "hit" }),
  historyKeys,
  list("orderedList", "ol"),
  list("bulletList", "ul"),
  item,
  roles,
  table,
  tr,
  cell,
  pageBreak,
  typography,
  paragraphSpacing,
  Insertion,
  Deletion,
  ...referenceTypes.map(reference),
  fieldClipboard,
  localMedia,
];
