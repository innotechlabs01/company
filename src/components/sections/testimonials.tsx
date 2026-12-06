import { Star } from "lucide-react";
import { Card } from "@/components/ui/card";
import { getDictionary, t } from "@/i18n/dictionary";
import { supabase } from "@/lib/supabase/server";

type TestimonialsSectionProps = {
  locale: "es" | "en";
};

type DisplayTestimonial = {
  id: string;
  name: string;
  role: string;
  company?: string;
  content: string;
  rating: number;
};

export default async function TestimonialsSection({
  locale,
}: TestimonialsSectionProps) {
  const dict = getDictionary(locale);

  let items: DisplayTestimonial[] = [];

  if (supabase) {
    const { data, error } = await supabase
      .from("testimonials")
      .select("id, name, role, company, content, rating")
      .eq("language", locale)
      .eq("approved", true)
      .order("created_at", { ascending: false })
      .limit(6);

    if (error) {
      console.error("Error fetching testimonials:", error);
    }

    if (data && data.length > 0) {
      items = data.map((row) => ({
        id: String(row.id),
        name: row.name,
        role: row.role,
        company: row.company ?? undefined,
        content: row.content,
        rating:
          typeof row.rating === "number" && row.rating >= 1 && row.rating <= 5
            ? row.rating
            : 5,
      }));
    }
  }

  // Solo mostrar testimonios reales de la base de datos.
  // Si no hay registros de Supabase para este idioma, no se renderiza nada:
  // ni título estático, ni tarjetas, ni link a otra página.
  if (items.length === 0) {
    return null;
  }

  const avgRating =
    items.length > 0
      ? (
          items.reduce((sum, item) => sum + item.rating, 0) / items.length
        ).toFixed(1)
      : "5.0";

  const gridClass =
    items.length === 1
      ? "grid grid-cols-1 max-w-xl mx-auto gap-6"
      : items.length === 2
        ? "grid grid-cols-1 md:grid-cols-2 max-w-4xl mx-auto gap-6"
        : "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6";

  return (
    <section className="py-24 lg:py-28 bg-muted/35 border-y border-border/60">
      <div className="mx-auto container-x">
        <div className="text-center mb-16">
          <p className="eyebrow text-primary mb-3">
            {t(dict, "testimonials.eyebrow", "Testimonios")}
          </p>
          <h2 className="display-lg mb-5 tracking-tight text-foreground">
            {t(dict, "testimonials.title", "Las experiencias hablan por sí solas.")}
          </h2>
          <p className="body-lg text-muted-foreground max-w-xl mx-auto leading-relaxed">
            {t(
              dict,
              "testimonials.subtitle",
              "Opiniones reales de quienes han trabajado conmigo y los resultados de sus proyectos.",
            )}
          </p>

          <div className="mt-6 inline-flex items-center gap-2.5 rounded-full border border-border bg-card px-4 py-1.5 shadow-xs">
            <div className="flex items-center gap-0.5" aria-hidden="true">
              {[1, 2, 3, 4, 5].map((star) => (
                <Star
                  key={star}
                  className={`h-3.5 w-3.5 ${
                    star <= Math.round(Number(avgRating))
                      ? "fill-amber-400 text-amber-400"
                      : "text-muted-foreground/30"
                  }`}
                />
              ))}
            </div>
            <span className="font-mono text-xs font-semibold text-foreground">
              {avgRating} / 5.0
            </span>
            <span className="text-xs text-muted-foreground">
              · {items.length}{" "}
              {items.length === 1
                ? locale === "en"
                  ? "review"
                  : "reseña"
                : locale === "en"
                  ? "reviews"
                  : "reseñas"}
            </span>
          </div>
        </div>

        <div className={gridClass}>
          {items.map((testimonial) => (
            <Card
              key={testimonial.id}
              className="p-7 bg-card border border-border hover:border-primary/40 hover:shadow-md transition-all flex flex-col justify-between"
            >
              <div>
                <div className="mb-4 flex items-center justify-between">
                  <span className="font-mono text-2xl font-bold text-primary/40 leading-none">
                    &ldquo;
                  </span>
                  <div
                    className="flex items-center gap-0.5"
                    aria-label={`${testimonial.rating} / 5`}
                  >
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Star
                        key={star}
                        className={`h-3.5 w-3.5 ${
                          star <= testimonial.rating
                            ? "fill-amber-400 text-amber-400"
                            : "text-muted-foreground/30"
                        }`}
                      />
                    ))}
                  </div>
                </div>
                <p className="body text-muted-foreground leading-relaxed mb-7">
                  {testimonial.content}
                </p>
              </div>
              <div className="flex items-center gap-3 pt-4 border-t border-border/60">
                <div className="w-9 h-9 rounded-full border border-border bg-muted flex items-center justify-center overflow-hidden shrink-0">
                  <span className="font-mono text-xs font-semibold text-foreground">
                    {testimonial.name.charAt(0)}
                  </span>
                </div>
                <div>
                  <p className="text-sm font-semibold text-foreground leading-tight">
                    {testimonial.name}
                  </p>
                  <p className="text-xs text-muted-foreground leading-tight mt-0.5">
                    {testimonial.role}
                    {testimonial.company ? ` · ${testimonial.company}` : ""}
                  </p>
                </div>
              </div>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
}
