import { Fragment } from 'react';
import type { Nutrients, Profile } from '../db/types';
import { hint } from '../domain/hints';
import { one } from '../domain/portion';

interface Props {
  head: string;
  values: Nutrients & { fiber?: number };
  missing?: boolean;
  norm?: Nutrients;
  goal?: Profile['goal'];
}

export function NutrientTable({ head, values, missing, norm, goal }: Props) {
  const rows = [
    ['Калории, ккал', 'calories'], ['Белки, г', 'protein'], ['Жиры, г', 'fat'], ['Углеводы, г', 'carbs'],
  ] as const;
  return (
    <table>
      <thead>
        <tr><th></th><th>{head}</th>{norm && <th>Норма</th>}</tr>
      </thead>
      <tbody>
        {rows.map(([label, key]) => {
          const tip = norm && goal ? hint(key, values[key], norm[key], goal) : undefined;
          return (
            <Fragment key={key}>
              <tr className={tip ? 'with-hint' : ''}>
                <th>{label}</th>
                <td>{key === 'calories' ? Math.round(values[key]) : one(values[key])}</td>
                {norm && <td>{norm[key]}</td>}
              </tr>
              {tip && <tr><td colSpan={3} className={`hint ${tip.tone}`}>{tip.text}</td></tr>}
            </Fragment>
          );
        })}
        <tr>
          <th>Клетчатка, г</th>
          <td>{missing || values.fiber === undefined ? 'не указана' : one(values.fiber)}</td>
          {norm && <td></td>}
        </tr>
      </tbody>
    </table>
  );
}
