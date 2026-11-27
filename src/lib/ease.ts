// An action that lets a box ease to its content's height instead of jumping when the content
// changes. It follows the content with the object model (allowed under the strict style policy,
// PS-8), never an inline style in the markup. The box needs `overflow: clip` and, once the
// `easing` class is added after the first measure, a height transition.

export function ease(node: HTMLElement) {
	const inner = node.firstElementChild as HTMLElement | null;
	if (!inner) return {};
	let ready = false;
	const observer = new ResizeObserver(() => {
		node.style.height = `${inner.offsetHeight}px`;
		if (!ready) requestAnimationFrame(() => node.classList.add('easing'));
		ready = true;
	});
	observer.observe(inner);
	return { destroy: () => observer.disconnect() };
}
