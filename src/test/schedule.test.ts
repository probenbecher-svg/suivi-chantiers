import { describe, expect, it } from 'vitest'
import { realignSteps, scheduleDates } from '../lib/schedule'

const st = (id: string, position: number, status: string, due_date: string | null) => ({ id, position, status, due_date })

describe('échéances', () => {
  it('répartit entre début et fin', () => {
    expect(scheduleDates([{ label: '', percent: 50 }, { label: '', percent: 50 }], '2026-09-07', '2026-11-07')).toEqual(['2026-09-07', '2026-11-07'])
  })
  it('recale les échéances non encaissées quand la fin du chantier change', () => {
    const steps = [st('a', 0, 'encaissee', '2026-09-07'), st('b', 1, 'appelee', '2026-09-27'), st('c', 2, 'a_appeler', '2026-10-18'), st('d', 3, 'a_appeler', '2026-11-07')]
    expect(realignSteps(steps, '2026-09-07', '2027-01-31')).toEqual([
      { id: 'b', due_date: '2026-10-26' },
      { id: 'c', due_date: '2026-12-13' },
      { id: 'd', due_date: '2027-01-31' },
    ])
  })
  it('ne change rien si les dates correspondent déjà ou sans date de début', () => {
    const steps = [st('a', 0, 'a_appeler', '2026-09-07'), st('b', 1, 'a_appeler', '2026-11-07')]
    expect(realignSteps(steps, '2026-09-07', '2026-11-07')).toEqual([])
    expect(realignSteps(steps, null, '2026-11-07')).toEqual([])
  })
  it('ignore les factures de TS', () => {
    const steps = [st('a', 0, 'a_appeler', null), { ...st('t', 1, 'a_appeler', '2026-10-01'), kind: 'ts' }, st('b', 2, 'a_appeler', null)]
    expect(realignSteps(steps, '2026-09-07', '2026-11-07')).toEqual([
      { id: 'a', due_date: '2026-09-07' },
      { id: 'b', due_date: '2026-11-07' },
    ])
  })
})
