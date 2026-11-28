/**
 * Colours for the Python and JavaScript samples on the developer pages, like a code editor, without a library:
 * comments, strings, keywords, numbers, function names, decorators and the constants True / None / null.
 * The colours are the .tok-* classes below (light, and dark under .fi-dark).
 */
const WORDS = {
  python: 'and as assert async await break class continue def del elif else except finally for from global if import in is lambda not or pass raise return try while with yield',
  javascript: 'async await break case catch class const continue default delete do else export extends finally for from function if import in instanceof let new of return switch throw try typeof var void while yield',
};
const CONSTANTS = new Set(['True', 'False', 'None', 'true', 'false', 'null', 'undefined']);

// Order matters: a comment or string is taken whole, so nothing inside it is coloured as code.
const PATTERNS = {
  python: /(#[^\n]*)|([rbf]{0,2}"""[\s\S]*?"""|[rbf]{0,2}"(?:\\.|[^"\\\n])*"|[rbf]{0,2}'(?:\\.|[^'\\\n])*')|(@[\w.]+)|(\b\d+(?:\.\d+)?\b)|(\b[A-Za-z_]\w*\b)/g,
  javascript: /(\/\/[^\n]*)|(`(?:\\.|[^`\\])*`|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*')|((?!))|(\b\d+(?:\.\d+)?\b)|(\b[A-Za-z_$][\w$]*\b)/g,
};

export function highlight(code, lang) {
  const language = PATTERNS[lang] ? lang : 'javascript';
  const keywords = new Set(WORDS[language].split(' '));
  const out = [];
  let last = 0;
  let n = 0;
  const add = (cls, text) => out.push(<span key={n++} className={cls}>{text}</span>);
  for (const m of code.matchAll(PATTERNS[language])) {
    const [text, comment, string, decorator, number, word] = m;
    if (m.index > last) out.push(code.slice(last, m.index));
    last = m.index + text.length;
    if (comment) add('tok-comment', text);
    else if (string) add('tok-string', text);
    else if (decorator) add('tok-decorator', text);
    else if (number) add('tok-number', text);
    else if (word && keywords.has(word)) add('tok-keyword', text);
    else if (word && CONSTANTS.has(word)) add('tok-constant', text);
    else if (word && code[last] === '(') add('tok-function', text);
    else out.push(text);
  }
  out.push(code.slice(last));
  return out;
}
