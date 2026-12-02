"use client";

import { useMemo, useState, useTransition, type FormEvent } from "react";

import { setJobCategoriesAction } from "@/actions/subscriptions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { categoryLimitMessage } from "@/lib/plans";

export function JobCategoryPicker({
  maxJobCategories,
  initial,
  categories,
}: {
  maxJobCategories: number;
  initial: string[];
  categories: readonly string[];
}) {
  const [selected, setSelected] = useState<string[]>(initial);
  const [extra, setExtra] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, startTransition] = useTransition();

  const allCategories = useMemo(() => {
    const set = new Set<string>(categories);
    for (const s of selected) set.add(s);
    return [...set];
  }, [categories, selected]);

  function toggle(cat: string) {
    setSaved(false);
    setError(null);
    setSelected((prev) => {
      if (prev.includes(cat)) return prev.filter((c) => c !== cat);
      if (prev.length >= maxJobCategories) {
        setError(categoryLimitMessage(maxJobCategories));
        return prev;
      }
      return [...prev, cat];
    });
  }

  function addExtra() {
    const cat = extra.trim().slice(0, 120);
    if (!cat) return;
    if (!allCategories.includes(cat)) {
      // adding a custom category counts toward the limit
      if (selected.length >= maxJobCategories && !selected.includes(cat)) {
        setError(categoryLimitMessage(maxJobCategories));
        return;
      }
      setSelected((prev) => (prev.includes(cat) ? prev : [...prev, cat]));
    } else {
      toggle(cat);
    }
    setExtra("");
  }

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    // frontend validation (server re-validates)
    if (selected.length > maxJobCategories) {
      e.preventDefault();
      setError(categoryLimitMessage(maxJobCategories));
      return;
    }
    setError(null);
    setSaved(false);
    const form = e.currentTarget;
    startTransition(async () => {
      const fd = new FormData(form);
      // ensure exactly our sanitized selection is sent
      fd.delete("categories");
      for (const c of selected) fd.append("categories", c);
      const result = await setJobCategoriesAction(fd);
      if (result.error) setError(result.error);
      else setSaved(true);
    });
    e.preventDefault();
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <p className="text-sm text-slate-600">
        Select up to <strong>{maxJobCategories}</strong> job {maxJobCategories === 1 ? "category" : "categories"}.{" "}
        {selected.length} / {maxJobCategories} selected.
      </p>

      <div className="grid gap-2 sm:grid-cols-2">
        {allCategories.map((cat) => (
          <label key={cat} className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm">
            <input
              type="checkbox"
              name="categories"
              value={cat}
              checked={selected.includes(cat)}
              onChange={() => toggle(cat)}
              disabled={!selected.includes(cat) && selected.length >= maxJobCategories}
            />
            {cat}
          </label>
        ))}
      </div>

      <div className="flex gap-2">
        <Input
          value={extra}
          onChange={(e) => setExtra(e.target.value)}
          placeholder="Add another category"
          maxLength={120}
        />
        <Button type="button" variant="secondary" onClick={addExtra}>Add</Button>
      </div>

      {error ? <p className="text-sm text-red-600" role="alert">{error}</p> : null}
      {saved ? <p className="text-sm text-emerald-600">Saved.</p> : null}

      <Button type="submit" disabled={pending}>{pending ? "Saving…" : "Save categories"}</Button>
    </form>
  );
}
