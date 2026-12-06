"use server";

import { Resend } from "resend";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { supabase } from "@/lib/supabase/server";

const FROM_EMAIL = process.env.FROM_EMAIL || "contacto@anthonyrivera.dev";
const NOTIFY_EMAIL = "anthonyrivera51@icloud.com";

const testimonialSchema = z.object({
  name: z.string().trim().min(2).max(120),
  role: z.string().trim().min(2).max(120),
  company: z.string().trim().min(1).max(120),
  project_type: z.enum([
    "landing_page",
    "web",
    "apps",
    "enterprise",
    "inhouse",
    "consulting",
    "other",
  ]),
  rating: z.number().int().min(1).max(5),
  content: z.string().trim().min(20).max(1500),
  language: z.enum(["es", "en"]),
  honeypot: z.string().optional(),
});

export type SubmitTestimonialInput = z.input<typeof testimonialSchema>;

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export async function submitTestimonial(
  input: SubmitTestimonialInput,
): Promise<{ ok: true } | { ok: false; error: string }> {
  // Silent reject for bots filling the hidden honeypot field
  if (input.honeypot && input.honeypot.trim().length > 0) {
    console.warn("Testimonial submission ignored: honeypot field was populated.");
    return { ok: true };
  }

  const parsed = testimonialSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error:
        input.language === "en"
          ? "Please check the required fields and make sure your testimonial is at least 20 characters."
          : "Revisa los campos obligatorios y asegúrate de que tu testimonio tenga al menos 20 caracteres.",
    };
  }

  if (!supabase) {
    return {
      ok: false,
      error:
        parsed.data.language === "en"
          ? "Database connection is not configured."
          : "La conexión con Supabase no está configurada.",
    };
  }

  const basePayload = {
    name: parsed.data.name,
    role: parsed.data.role,
    company: parsed.data.company,
    project_type: parsed.data.project_type,
    content: parsed.data.content,
    language: parsed.data.language,
    demo: false,
    featured: false,
    approved: true,
  };

  let { error } = await supabase
    .from("testimonials")
    .insert({ ...basePayload, rating: parsed.data.rating });

  // Graceful fallback if the `rating` column hasn't been added in Supabase yet
  if (error && /rating/i.test(error.message)) {
    const fallback = await supabase.from("testimonials").insert(basePayload);
    error = fallback.error;
  }

  if (error) {
    console.error("Error inserting testimonial:", error);
    return {
      ok: false,
      error:
        parsed.data.language === "en"
          ? "We couldn't save your testimonial right now. Please try again."
          : "No pudimos guardar tu testimonio en este momento. Intenta de nuevo.",
    };
  }

  // Non-blocking email notification so Anthony knows a new testimonial arrived
  if (process.env.RESEND_API_KEY) {
    try {
      const resend = new Resend(process.env.RESEND_API_KEY);
      await resend.emails.send({
        from: FROM_EMAIL,
        to: [NOTIFY_EMAIL],
        subject: `[Nuevo testimonio] ${parsed.data.name} (${parsed.data.rating}/5)`,
        html: `
<h2>Nuevo testimonio recibido</h2>
<p><b>Nombre:</b> ${escapeHtml(parsed.data.name)}</p>
<p><b>Cargo:</b> ${escapeHtml(parsed.data.role)} · ${escapeHtml(parsed.data.company)}</p>
<p><b>Proyecto:</b> ${escapeHtml(parsed.data.project_type)} | <b>Idioma:</b> ${parsed.data.language} | <b>Calificación:</b> ${parsed.data.rating}/5</p>
<blockquote style="border-left:3px solid #1688f8;padding-left:12px;color:#334155;">${escapeHtml(parsed.data.content).replace(/\n/g, "<br>")}</blockquote>
<p style="font-size:12px;color:#64748b;">Puedes ocultarlo en cualquier momento cambiando <code>approved = false</code> en Supabase.</p>
        `,
      });
    } catch (notifyErr) {
      console.error("Non-blocking testimonial email notification error:", notifyErr);
    }
  }

  revalidatePath(`/${parsed.data.language}/testimonios`);
  revalidatePath(`/${parsed.data.language}`);

  return { ok: true };
}
