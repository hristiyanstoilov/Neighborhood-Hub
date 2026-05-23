import { AppIcon, type AppIconName } from '@/components/ui/app-icon'

interface Feature {
  icon: AppIconName
  title: string
  description: string
}

interface FeaturesSectionProps {
  title: string
  subtitle: string
  features: Feature[]
}

export function FeaturesSection({ title, subtitle, features }: FeaturesSectionProps) {
  return (
    <section className="py-16 border-t border-gray-100">
      <h2 className="text-2xl font-bold text-center text-gray-900 mb-2">{title}</h2>
      <p className="text-center text-gray-500 mb-10 text-sm max-w-md mx-auto">{subtitle}</p>

      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-5">
        {features.map((f) => (
          <div
            key={f.title}
            className="bg-white rounded-xl border border-gray-200 p-6 flex flex-col items-center text-center hover:border-green-300 hover:shadow-sm transition-all"
          >
            <div className="mb-4 inline-flex rounded-full bg-emerald-50 p-3 text-emerald-700">
              <AppIcon name={f.icon} size={24} />
            </div>
            <h3 className="font-semibold text-gray-900 mb-2">{f.title}</h3>
            <p className="text-sm text-gray-500 leading-relaxed">{f.description}</p>
          </div>
        ))}
      </div>
    </section>
  )
}
