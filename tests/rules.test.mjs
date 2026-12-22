import { RuleTester } from 'eslint'

import plugin from '../dist/index.js'
import parser from '../dist/parser.js'

const tester = new RuleTester({ languageOptions: { parser } })
tester.run('button-has-type', plugin.rules['button-has-type'], {
	invalid: [
		{
			code: '<template><button class="save">Save</button></template>',
			errors: [
				{
					column: 12,
					line: 1,
					messageId: 'missing',
					suggestions: [
						{ messageId: 'button', output: '<template><button type="button" class="save">Save</button></template>' },
						{ messageId: 'submit', output: '<template><button type="submit" class="save">Save</button></template>' },
					],
				},
			],
			output: null,
		},
	],
	valid: [
		{ code: '<template><button type="submit">Send</button></template>' },
		{ code: '<script lang="ts">const type = "button";</script><template><button bind:type="type">Run</button></template>' },
		{ code: '<template><Button /></template>' },
	],
})

tester.run('prefer-ui-components', plugin.rules['prefer-ui-components'], {
	invalid: [
		{ code: '<template><button type="button">Save</button></template>', errors: [{ column: 12, data: { component: 'UIButton', tag: 'button' }, line: 1, messageId: 'prefer' }], output: null },
		{ code: '<template><input /></template>', errors: [{ data: { component: 'UIInput', tag: 'input' }, messageId: 'prefer' }], output: null },
		{ code: '<template><input type="email" /></template>', errors: [{ data: { component: 'UIInput', tag: 'input' }, messageId: 'prefer' }], output: null },
		{ code: '<template><input type="checkbox" /></template>', errors: [{ data: { component: 'UICheckbox', tag: 'input' }, messageId: 'prefer' }], output: null },
		{ code: '<template><input type="radio" /></template>', errors: [{ data: { component: 'UIRadioGroup', tag: 'input' }, messageId: 'prefer' }], output: null },
		{ code: '<template><input type="range" /></template>', errors: [{ data: { component: 'UISlider', tag: 'input' }, messageId: 'prefer' }], output: null },
		{ code: '<script lang="ts">const kind = "hidden";</script><template><input bind:type="kind" /></template>', errors: [{ data: { component: 'UIInput', tag: 'input' }, messageId: 'prefer' }], output: null },
		{ code: '<template><textarea></textarea></template>', errors: [{ data: { component: 'UITextarea', tag: 'textarea' }, messageId: 'prefer' }], output: null },
		{ code: '<template><select></select></template>', errors: [{ data: { component: 'UISelect', tag: 'select' }, messageId: 'prefer' }], output: null },
		{ code: '<template><dialog></dialog></template>', errors: [{ data: { component: 'UIModal', tag: 'dialog' }, messageId: 'prefer' }], output: null },
		{ code: '<template><table></table></template>', errors: [{ data: { component: 'UITable', tag: 'table' }, messageId: 'prefer' }], output: null },
		{ code: '<template><UICard><snippet name="default"><div><button type="button">a</button></div></snippet></UICard></template>', errors: [{ data: { component: 'UIButton', tag: 'button' }, messageId: 'prefer' }], output: null },
		{ code: '<template><table></table><button type="button">a</button></template>', errors: [{ data: { component: 'UIButton', tag: 'button' }, messageId: 'prefer' }], options: [{ allow: ['table'] }], output: null },
	],
	valid: [
		{ code: '<template><UIButton>Save</UIButton><Button /><UITable /></template>' },
		{ code: '<template><input type="hidden" name="token" /></template>' },
		{ code: '<template><input type="HIDDEN" name="token" /></template>' },
		{ code: '<template><x-select></x-select><label>Name</label><form></form></template>' },
		{ code: '<template><pre>&lt;button&gt;</pre><code>button</code></template>', name: 'the name of a tag in a text is not a tag' },
		{ code: '<template><table></table><button type="button">a</button></template>', options: [{ allow: ['table', 'button'] }] },
		{ code: '<script lang="ts">const html = "<button>";</script><template><p>{html}</p></template>' },
		{ code: '<template><UIModal><snippet name="default"><p /></snippet></UIModal></template>' },
	],
})

tester.run('no-autofocus', plugin.rules['no-autofocus'], {
	invalid: [
		{
			code: '<template><input autofocus></template>',
			errors: [{ messageId: 'unexpected', suggestions: [{ messageId: 'remove', output: '<template><input ></template>' }] }],
			output: null,
		},
	],
	valid: [
		{ code: '<template><input /></template>' },
		{ code: '<template><Input autofocus /></template>' },
		{ code: '<template><x-editor autofocus></x-editor></template>' },
	],
})
