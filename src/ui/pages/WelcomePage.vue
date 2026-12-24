<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { fromMinutesField, fromMoneyField, rd } from '@/domain/format'
import { periodProblem } from '@/domain/periods'
import type { Period, Settings } from '@/domain/types'
import { useAccount } from '../account'
import GoogleButton from '../components/GoogleButton.vue'
import ImportCopy from '../components/ImportCopy.vue'
import InstallGuide from '../components/InstallGuide.vue'
import NumberRow from '../components/NumberRow.vue'
import PeriodFields from '../components/PeriodFields.vue'
import SyncNote from '../components/SyncNote.vue'
import ScheduleFields from '../components/ScheduleFields.vue'
import { installed, isIphone, keepData } from '../device'
import { DEFAULT_SETTINGS, FROM_THE_START, useHours } from '../hours'

type Step = 'install' | 'pay' | 'schedule' | 'dates'

const { today, periodOf, saveSettings, replaceTerms, savePeriod } = useHours()
const { hasAccounts, googleReady, user } = useAccount()

/** On an iPhone the icon comes first: what is written in Safari does not get to the icon. */
const step = ref<Step>(isIphone && !installed ? 'install' : 'pay')
const steps: Step[] = ['pay', 'schedule', 'dates']
const position = computed(() => steps.indexOf(step.value) + 1)

const rate = ref('')
const double = ref('')
const touchedDouble = ref(false)
const minutes = ref({ lunch: '60', breaks: '30', dispo: '20' })
const schedule = ref<Settings>({ ...DEFAULT_SETTINGS })
const { from, to, payDate } = periodOf(today.value)
const period = ref<Period>({ from, to, payDate })

const hourly = computed(() => fromMoneyField(rate.value))
const doubleRate = computed(() => fromMoneyField(double.value))
const allowed = computed(() => ({
  lunch: fromMinutesField(minutes.value.lunch),
  breaks: fromMinutesField(minutes.value.breaks),
  dispo: fromMinutesField(minutes.value.dispo),
}))
const problem = ref<string | null>(null)

function setRate(value: string) {
  rate.value = value
  const amount = fromMoneyField(value)
  if (!touchedDouble.value) double.value = amount === null ? '' : String((amount * 2) / 100)
}
function setDouble(value: string) {
  double.value = value
  touchedDouble.value = true
}

const heading = ref<HTMLElement>()
async function go(next: Step) {
  problem.value = null
  step.value = next
  await nextTick()
  scrollTo({ top: 0 })
  heading.value?.focus()
}

function finishPay() {
  if (!hourly.value) problem.value = 'Escribe cuánto te pagan la hora.'
  else if (!doubleRate.value) problem.value = 'Escribe cuánto te pagan la hora doble.'
  else void go('schedule')
}
function finishSchedule() {
  if (Object.values(allowed.value).includes(null)) problem.value = 'Revisa los minutos.'
  else if (!schedule.value.weekdays.length) problem.value = 'Elige al menos un día.'
  else void go('dates')
}

const saving = ref(false)
async function finish(withDates: boolean) {
  problem.value = withDates ? periodProblem(period.value, []) : null
  if (problem.value || saving.value) return
  saving.value = true
  void keepData()
  if (withDates) await savePeriod(period.value)
  await replaceTerms({
    from: FROM_THE_START,
    hourly: hourly.value!,
    double: doubleRate.value!,
    lunch: allowed.value.lunch!,
    breaks: allowed.value.breaks!,
    dispo: allowed.value.dispo!,
  })
  // Last, because having settings is what opens the rest of the app.
  await saveSettings(schedule.value)
}
</script>

<template>
  <main class="flex min-h-dvh flex-col lg:grid lg:grid-cols-[minmax(320px,2fr)_3fr]">
    <header
      class="on-dark bg-plum-900 px-5 pt-[calc(1.5rem+env(safe-area-inset-top))] pb-6 text-white lg:flex lg:flex-col lg:justify-center lg:px-12"
    >
      <div class="mx-auto w-full max-w-120 lg:mx-0">
        <p class="font-bold lg:text-xl">Call my center</p>
        <p class="mt-2 text-[28px] leading-tight font-semibold lg:text-[40px]">
          Anota tus horas y mira cuánto vas a cobrar.
        </p>
      </div>
    </header>

    <div
      class="flex flex-1 flex-col px-5 pt-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] lg:justify-center lg:overflow-y-auto lg:px-16"
    >
      <div class="mx-auto flex w-full max-w-120 flex-1 flex-col lg:mx-0 lg:flex-none">
        <template v-if="step === 'install'">
          <InstallGuide />
          <div class="mt-auto pt-8">
            <button type="button" class="pill pill-line w-full" @click="go('pay')">
              Seguir en Safari
            </button>
          </div>
        </template>

        <form
          v-else
          class="flex flex-1 flex-col"
          novalidate
          @submit.prevent="
            step === 'pay' ? finishPay() : step === 'schedule' ? finishSchedule() : finish(true)
          "
        >
          <p class="text-sm font-semibold text-soft">Paso {{ position }} de 3</p>
          <h1 ref="heading" tabindex="-1" class="mt-1 text-2xl outline-none">
            {{
              step === 'pay'
                ? '¿Cuánto te pagan?'
                : step === 'schedule'
                  ? '¿Cuál es tu horario?'
                  : '¿Cuándo cobras?'
            }}
          </h1>

          <div v-if="step === 'pay'" class="mt-3">
            <NumberRow
              id="tarifa"
              :model-value="rate"
              label="Hora normal"
              unit="pesos"
              :valid="!rate || hourly !== null"
              @update:model-value="setRate"
            />
            <NumberRow
              id="doble"
              :model-value="double"
              label="No agendado o feriado"
              unit="pesos"
              :valid="!double || doubleRate !== null"
              @update:model-value="setDouble"
            />
            <p v-if="hourly" class="mt-3 text-soft">Un día de 8 horas son {{ rd(hourly * 8) }}.</p>
            <div class="mt-8 flex flex-col gap-2 border-t border-line pt-5">
              <template v-if="user">
                <p>
                  Entraste como <strong class="break-all">{{ user.email }}</strong>
                </p>
                <SyncNote class="text-soft" />
              </template>
              <h2 v-else>¿Ya la usabas?</h2>
              <GoogleButton v-if="hasAccounts && !user && googleReady !== false" />
              <ImportCopy />
            </div>
          </div>

          <div v-else-if="step === 'schedule'" class="mt-3">
            <ScheduleFields v-model="schedule" />
            <h2 class="mt-6 mb-1">Tiempo que te toca</h2>
            <NumberRow
              id="lunch"
              v-model="minutes.lunch"
              label="Lunch, sin pago"
              unit="min"
              :valid="allowed.lunch !== null"
            />
            <NumberRow
              id="breaks"
              v-model="minutes.breaks"
              label="Breaks, en total al día"
              unit="min"
              :valid="allowed.breaks !== null"
            />
            <NumberRow
              id="dispo"
              v-model="minutes.dispo"
              label="Dispo por cada 8 horas"
              unit="min"
              :valid="allowed.dispo !== null"
            />
          </div>

          <div v-else class="mt-3">
            <p class="mb-4 text-soft">
              Están en la carta de cobros que te dan cada año. Pon la quincena de ahora; las otras
              las agregas después en Ajustes.
            </p>
            <PeriodFields v-model="period" />
          </div>

          <p v-if="problem" role="alert" class="mt-3 font-semibold text-wine">{{ problem }}</p>

          <div class="mt-auto flex flex-col gap-2.5 pt-8">
            <button type="submit" class="pill pill-main w-full" :disabled="saving">
              {{ step === 'dates' ? 'Empezar' : 'Seguir' }}
            </button>
            <button
              v-if="step === 'dates'"
              type="button"
              class="pill pill-line w-full"
              :disabled="saving"
              @click="finish(false)"
            >
              No tengo las fechas
            </button>
            <button
              v-if="step !== 'pay'"
              type="button"
              class="link min-h-11"
              @click="go(step === 'dates' ? 'schedule' : 'pay')"
            >
              Volver
            </button>
            <p v-else class="text-center text-sm">
              <RouterLink :to="{ name: 'privacy' }" class="link">Privacidad</RouterLink>
            </p>
          </div>
        </form>
      </div>
    </div>
  </main>
</template>
