"use client";

// Submit button for the delete form: asks "Are you sure?" first.
export function DeleteGameButton({ title }: { title: string }) {
  return (
    <button
      type="submit"
      onClick={(event) => {
        if (!window.confirm(`Delete "${title}" permanently? This cannot be undone.`)) {
          event.preventDefault();
        }
      }}
      className="rounded-lg border border-danger/50 px-3 py-1.5 text-sm text-danger hover:bg-danger/10"
    >
      Delete
    </button>
  );
}
