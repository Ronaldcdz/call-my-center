import { useMediaQuery } from '@vueuse/core'
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { isIsoDate } from '@/domain/dates'
import type { IsoDate } from '@/domain/types'
import { useHours } from './hours'

/** From here on there is room for the money, the week and the form side by side. */
export const useWide = () => useMediaQuery('(min-width: 1024px)')

/** The day and fortnight on screen. They live in the address, so going back works as expected. */
export function useView() {
  const route = useRoute()
  const router = useRouter()
  const { today, periodOf } = useHours()

  const asDate = (value: unknown): IsoDate | null =>
    typeof value === 'string' && isIsoDate(value) ? value : null
  const date = computed(() => asDate(route.query.dia) ?? today.value)
  const period = computed(() => periodOf(date.value))
  const isCurrent = computed(
    () => period.value.from <= today.value && today.value <= period.value.to,
  )
  const queryFor = (day: IsoDate) => (day === today.value ? {} : { dia: day })

  return {
    date,
    period,
    isCurrent,
    queryFor,
    goToDay: (day: IsoDate, name: 'today' | 'fortnight' = 'today') =>
      router.push({ name, query: queryFor(day) }),
  }
}
