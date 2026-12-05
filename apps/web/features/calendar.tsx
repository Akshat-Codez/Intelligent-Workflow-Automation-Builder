"use client";

import { useState } from "react";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { SegmentedControl, SegmentedControlItem } from "@astryxdesign/core/SegmentedControl";
import { Text } from "@astryxdesign/core/Text";
import { availability, demoToday, demoWeeks, scenarios, shortDate, teams, type LeaveRequest } from "../lib/demo";

const weekdayFormat = new Intl.DateTimeFormat("en-GB", { weekday: "short", timeZone: "UTC" });

export function Calendar({ requests }: { requests: LeaveRequest[] }) {
  const [week, setWeek] = useState(1);
  const period = demoWeeks[week];
  const roster = teams.map(team => {
    const { headcount, minimum } = scenarios[team];
    const days = period.dates.map(date => {
      const available = availability(team, date, requests);
      return { date, available, shortage: Math.max(0, minimum - available) };
    });
    return { team, headcount, minimum, days };
  });
  const gaps = roster.reduce((total, { days }) => total + days.filter(day => day.shortage > 0).length, 0);

  return <section className="card coverage-ledger" aria-labelledby="availability-title">
    <HStack padding={4} gap={3} justify="between" align="center" wrap="wrap">
      <Heading level={2} id="availability-title">Team availability</Heading>
      <SegmentedControl label="Calendar week" value={String(week)} onChange={value => setWeek(Number(value))} size="sm">
        {demoWeeks.map(({ label }, index) => <SegmentedControlItem key={label} value={String(index)} label={label} />)}
      </SegmentedControl>
    </HStack>
    <p className="ledger-summary" role="status">
      <strong>{gaps === 0 ? "All teams meet target" : `${gaps} staffing ${gaps === 1 ? "gap" : "gaps"}`}</strong>
      <Text type="supporting" color="secondary">Week of {shortDate(period.dates[0])}</Text>
    </p>
    <table className="coverage-table">
      <caption className="sr-only">Available staff for {period.label}</caption>
      <thead><tr>
        <th scope="col">Team</th>
        {period.dates.map(date => <th scope="col" key={date} data-today={date === demoToday || undefined}>
          <time dateTime={date} aria-current={date === demoToday ? "date" : undefined}>
            <Text as="span" display="block" type="label">{weekdayFormat.format(new Date(date + "T00:00:00Z"))}</Text>
            <Text type="supporting" color="secondary">{shortDate(date)}</Text>
          </time>
        </th>)}
      </tr></thead>
      <tbody>{roster.map(({ team, headcount, minimum, days }) => <tr key={team}>
        <th scope="row">
          <Text type="label" size="sm" display="block" weight="semibold">{team}</Text>
          <Text type="supporting" color="secondary">Min. {minimum}</Text>
        </th>
        {days.map(({ date, available, shortage }) => <td className="ledger-day" key={date} data-gap={shortage > 0 || undefined}>
          <Text type="label" weight="semibold" hasTabularNumbers>
            {available}<Text color="secondary" type="supporting">/{headcount}</Text>
          </Text>
          <meter className="ledger-meter" value={available} max={headcount} low={minimum} optimum={headcount}
            aria-label={`${available} of ${headcount} available${shortage ? ", below target" : ""}`} />
          {shortage > 0 && <Text type="supporting" display="block" color="inherit">{shortage} short</Text>}
        </td>)}
      </tr>)}</tbody>
    </table>
    <p className="view-note">Each bar shows available staff out of the team’s total headcount. The minimum is the team’s staffing target.</p>
  </section>;
}
