import Link from "next/link";
import type { Metadata } from "next";
import { getRecipeById } from "@/lib/repos/recipes";
import { ShareableRecipeView } from "@/components/ShareableRecipeView";

export const dynamic = "force-dynamic";

type PageProps = {
  params: Promise<{ id: string }>;
};

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  const recipeId = Number(id);
  const recipe = Number.isInteger(recipeId) && recipeId > 0 ? getRecipeById(recipeId) : null;

  if (!recipe) {
    return {
      title: "Receta no encontrada · CasaHub",
    };
  }

  const totalMinutes = (recipe.prep_minutes || 0) + (recipe.cook_minutes || 0);
  const description =
    recipe.description ||
    `${totalMinutes} min · ${recipe.servings} raciones · ${recipe.ingredients.length} ingredientes`;

  return {
    title: `${recipe.title} · CasaHub`,
    description,
    openGraph: {
      title: recipe.title,
      description,
      images: recipe.image_url ? [recipe.image_url] : undefined,
    },
  };
}

export default async function RecipeDetailPage({ params }: PageProps) {
  const { id } = await params;
  const recipeId = Number(id);
  const recipe = Number.isInteger(recipeId) && recipeId > 0 ? getRecipeById(recipeId) : null;

  if (!recipe) {
    return (
      <div className="max-w-xl mx-auto rounded-3xl bg-white border border-stone-200/80 p-10 text-center space-y-4">
        <h1 className="text-2xl font-extrabold">Receta no encontrada</h1>
        <p className="text-sm text-stone-500">
          El enlace puede corresponder a una receta que ya no está en el recetario.
        </p>
        <Link
          href="/recipes"
          className="min-h-[48px] px-5 rounded-2xl btn-primary font-bold text-sm inline-flex items-center justify-center"
        >
          Volver al recetario
        </Link>
      </div>
    );
  }

  return <ShareableRecipeView recipe={recipe} />;
}
