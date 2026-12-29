/**
 * Declared styles of an element, read from the document's style sheets.
 *
 * jsdom resolves computed styles for a fixed 1024px wide viewport, so
 * `getComputedStyle` always includes the `md` and `lg` breakpoints and
 * resolves design tokens to their values. These helpers return the
 * declarations as written instead, so tests can check the narrow and the
 * wide layout and the design tokens a component uses.
 */

type Breakpoint = 'base' | 'md'

type Declarations = Record<string, string>

const mdCondition = 'min-width: 48rem'

/**
 * The declarations of a rule as written. jsdom expands a shorthand with a
 * `var()` value (such as `gap`) into longhands without a value, so the
 * shorthands are read by the names that appear in the rule's text.
 */
function declarations(declaration: CSSStyleDeclaration) {
  const style: Declarations = {}
  const written = Array.from(
    declaration.cssText.matchAll(/(?:^|;)\s*(--[\w-]+|[a-z-]+)\s*:/g),
    (match) => match[1],
  )
  for (let index = 0; index < declaration.length; index++)
    written.push(declaration.item(index))
  for (const property of written) {
    const value = declaration.getPropertyValue(property)
    if (value) style[property] = value
  }
  return style
}

/**
 * Collects the declarations of matching rules with their cascade layer, so
 * later layers (such as Chakra's utilities over its recipes) win as in a
 * browser. Specificity is not considered.
 */
function collect(
  rules: CSSRuleList,
  element: Element,
  breakpoint: Breakpoint,
  context: { layer: string | null; media: string | null },
  layerOrder: Array<string>,
  matches: Array<{ layer: string | null; style: Declarations }>,
) {
  for (const rule of rules) {
    if (rule instanceof CSSLayerStatementRule) {
      for (const name of rule.nameList)
        if (!layerOrder.includes(name)) layerOrder.push(name)
    } else if (rule instanceof CSSLayerBlockRule) {
      if (!layerOrder.includes(rule.name)) layerOrder.push(rule.name)
      collect(
        rule.cssRules,
        element,
        breakpoint,
        { ...context, layer: rule.name },
        layerOrder,
        matches,
      )
    } else if (rule instanceof CSSMediaRule) {
      collect(
        rule.cssRules,
        element,
        breakpoint,
        { ...context, media: rule.conditionText },
        layerOrder,
        matches,
      )
    } else if (rule instanceof CSSStyleRule) {
      const applies =
        breakpoint === 'base'
          ? context.media === null
          : context.media?.includes(mdCondition)
      if (!applies || !element.matches(rule.selectorText)) continue
      matches.push({ layer: context.layer, style: declarations(rule.style) })
    } else if ('cssRules' in rule) {
      collect(
        (rule as CSSGroupingRule).cssRules,
        element,
        breakpoint,
        context,
        layerOrder,
        matches,
      )
    }
  }
}

function declaredStyle(element: Element, breakpoint: Breakpoint) {
  const layerOrder: Array<string> = []
  const matches: Array<{ layer: string | null; style: Declarations }> = []
  for (const sheet of document.styleSheets)
    collect(
      sheet.cssRules,
      element,
      breakpoint,
      { layer: null, media: null },
      layerOrder,
      matches,
    )
  // Unlayered styles win over every layer.
  const rank = (layer: string | null) =>
    layer === null ? layerOrder.length : layerOrder.indexOf(layer)
  const style: Declarations = {}
  for (const match of matches
    .map((entry, index) => ({ ...entry, index }))
    .sort((a, b) => rank(a.layer) - rank(b.layer) || a.index - b.index))
    Object.assign(style, match.style)
  return style
}

/** Declarations that apply to the element without a breakpoint. */
export function baseStyle(element: Element) {
  return declaredStyle(element, 'base')
}

/** Declarations that apply to the element from the `md` breakpoint on. */
export function mdStyle(element: Element) {
  return declaredStyle(element, 'md')
}
