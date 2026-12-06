/**
 * JSON-LD is written into a <script> element as raw text, so "<" is replaced by its unicode escape:
 * no value in it (an article title, say) can ever close the script early. The result is still valid JSON.
 */
export const ldScript = (graph: unknown[]) => JSON.stringify({ "@context": "https://schema.org", "@graph": graph }).replace(/</g, "\\u003c");
