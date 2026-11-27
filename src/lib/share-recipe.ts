export type ShareResult = "shared" | "copied" | "cancelled";

export function getRecipeShareUrl(recipeId: number): string {
  if (typeof window === "undefined") {
    return `/recipes/${recipeId}`;
  }
  return `${window.location.origin}/recipes/${recipeId}`;
}

async function copyTextFallback(text: string): Promise<void> {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  document.body.appendChild(textarea);
  textarea.select();
  document.execCommand("copy");
  document.body.removeChild(textarea);
}

export async function shareRecipeUrl(recipe: {
  id: number;
  title: string;
}): Promise<ShareResult> {
  const url = getRecipeShareUrl(recipe.id);

  if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
    try {
      await navigator.share({
        title: recipe.title,
        text: `Mira esta receta: ${recipe.title}`,
        url,
      });
      return "shared";
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        return "cancelled";
      }
    }
  }

  await copyTextFallback(url);
  return "copied";
}
