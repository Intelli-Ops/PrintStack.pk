import { inputClass } from "./ui";

/** Plain GET form: puts ?q=... in the URL, so search results can be bookmarked. */
export function SearchBox({ defaultValue, placeholder }: { defaultValue?: string; placeholder: string }) {
  return (
    <form className="mb-4 flex max-w-md gap-2" role="search">
      <input name="q" type="search" defaultValue={defaultValue} placeholder={placeholder} aria-label="Search" className={inputClass()} />
      <button className="rounded-lg bg-white px-4 text-sm font-semibold ring-1 ring-line hover:bg-canvas">Search</button>
    </form>
  );
}
