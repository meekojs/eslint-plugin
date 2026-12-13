# meeko/no-signal-literal

Avisa de un objeto literal con `value` que se anota como `Signal<T>` o `ReadonlySignal<T>`. TypeScript lo acepta porque comparte la forma de una señal, pero el runtime de Meeko sólo reconoce las señales que crea él mismo (`signal`, `lensSignal`): un objeto escrito a mano no se suscribe, no notifica y falla al renderizar con `model` o con un enlace, lejos de donde se escribió. `meeko check` no puede distinguirlo porque `Signal<T>` no lleva una marca nominal.

La regla avisa cuando el objeto, con una propiedad `value` (`get value()`, `set value(next)` o `value: …`), es:

- el valor que devuelve una función con tipo de retorno `Signal<T>` o `ReadonlySignal<T>`;
- el inicializador de una variable anotada con esos tipos;
- el operando de `as Signal<T>` o `satisfies Signal<T>`.

Incorrecto:

```ts
export function useSearchParam(): Signal<string> {
	return {
		get value() {
			return read()
		},
		set value(next) {
			write(next)
		},
	}
}
```

Correcto: crea la señal con `lensSignal`, que sí lleva la marca del runtime.

```ts
export function useSearchParam(): Signal<string> {
	return lensSignal(
		() => read(),
		(next) => write(next),
	)
}
```

No tiene opciones ni autofix. Está en `recommended` y en `defineEslint` con nivel `warn`, para `.js`, `.ts` y `.meeko`, junto a `rules-of-composables`, porque los composables son donde se escriben. Para subirla a error:

```ts
export default defineEslint({ rules: { 'meeko/no-signal-literal': 'error' } })
```

## Límites

- Es una comprobación sintáctica: no usa tipos. Un objeto que llega a un `Signal<T>` por otro camino (un parámetro, un alias del tipo, una asignación posterior) no se avisa.
- Sólo reconoce los nombres `Signal` y `ReadonlySignal`, también con prefijo de espacio de nombres (`Meeko.Signal`).
