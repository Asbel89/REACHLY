export function AuthHeading({
  title,
  subtitle,
}: {
  title: string;
  subtitle: string;
}) {
  return (
    <div className="mb-7">
      <h1 className="text-2xl font-semibold tracking-tight text-navy-900">{title}</h1>
      <p className="mt-1.5 text-sm leading-relaxed text-slate-500">{subtitle}</p>
    </div>
  );
}
