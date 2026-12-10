import { type Config } from 'prettier'

// The published Prettier plugin of Meeko formats the `.meeko` fixtures and the Markdown of the docs.
const config: Config & { meekoIndentSections: boolean } = {
	plugins: ['@meekojs/prettier-plugin'],
	endOfLine: 'auto',
	// The plugin keeps the text of a template only with 'css' or 'strict': 'ignore' hands the whitespace to Prettier's HTML printer, which adds or drops visible spaces.
	htmlWhitespaceSensitivity: 'css',
	meekoIndentSections: true,
	overrides: [
		// The examples of the documentation are `html` fences in Meeko syntax: Prettier's HTML parser would change what they say.
		{
			files: '*.md',
			options: { embeddedLanguageFormatting: 'off' },
		},
	],
	printWidth: 800,
	semi: false,
	singleAttributePerLine: true,
	singleQuote: true,
	tabWidth: 2,
	useTabs: true,
}

export default config
