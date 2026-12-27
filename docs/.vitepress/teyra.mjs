export default {
  name: 'teyra',
  aliases: ['te'],
  scopeName: 'source.teyra',
  patterns: [
    { match: '//.*$', name: 'comment.line.double-slash.teyra' },
    { begin: '/\\*', end: '\\*/', name: 'comment.block.teyra' },
    { begin: '"', end: '"', name: 'string.quoted.double.teyra', patterns: [
      { match: '\\\\.', name: 'constant.character.escape.teyra' },
    ] },
    { begin: '`', end: '`', name: 'string.template.teyra', patterns: [
      { begin: '\\$\\{', end: '\\}', name: 'meta.interpolation.teyra', patterns: [{ include: '$self' }] },
      { match: '\\\\.', name: 'constant.character.escape.teyra' },
    ] },
    { match: '\\b(?:import|export|from|as|let|const|fn|return|if|else|for|in|while|break|continue|defer|match|struct|enum|type|interface|entity|new|test|async|await|move|mut|unsafe|private|extern)\\b', name: 'keyword.control.teyra' },
    { match: '\\bborrows\\b(?=\\s+[a-zA-Z_][a-zA-Z_0-9]*)', name: 'keyword.control.teyra' },
    { match: '\\b(?:true|false|null)\\b', name: 'constant.language.teyra' },
    { match: '\\b(?:int|uint|bool|string|float|void|i(?:8|16|32|64|128)|u(?:8|16|32|64|128)|f(?:32|64))\\b', name: 'storage.type.teyra' },
    { match: '\\b(?:0[xX][0-9A-Fa-f]+|[0-9]+(?:\\.[0-9]+)?(?:[Ee][+-]?[0-9]+)?)\\b', name: 'constant.numeric.teyra' },
    { match: '@[a-z_][a-zA-Z_0-9]*', name: 'entity.name.function.decorator.teyra' },
    { match: '\\b[A-Z][a-zA-Z0-9_]*\\b', name: 'entity.name.type.teyra' },
    { match: '\\b[a-z_][a-zA-Z0-9_]*(?=\\s*\\()', name: 'entity.name.function.teyra' },
  ],
};
