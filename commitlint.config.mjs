export default {
  extends: ['@commitlint/config-conventional'],
  plugins: [
    {
      rules: {
        // Every commit says which AI wrote it, or `AI: none`.
        'ai-trailer': ({ raw }) => [
          /^AI: \S+/m.test(raw),
          'the message needs an "AI: <model>" line',
        ],
      },
    },
  ],
  rules: { 'ai-trailer': [2, 'always'], 'footer-leading-blank': [0], 'body-max-line-length': [0] },
}
