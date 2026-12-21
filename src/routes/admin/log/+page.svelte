<script lang="ts">
	import { pageTitle } from '#lib/brand.ts';
	import type { LogKind, LogLevel } from '#lib/server/cardroom/index.ts';
	import { formatCardRoomTime } from '#lib/time.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const levelLabels: Record<LogLevel, string> = { info: 'Info', warning: 'Warning', error: 'Error' };
	const kindLabels: Record<LogKind, string> = { admin: 'Admin', player: 'Player', system: 'System' };

	const filtered = $derived(
		data.filters.kind !== '' || data.filters.problemsOnly || data.filters.query.trim() !== ''
	);
</script>

<svelte:head>
	<title>{pageTitle('Admin · Log')}</title>
</svelte:head>

<h1>Log</h1>

<form method="GET" class="filters">
	<label>
		Kind
		<select name="kind" value={data.filters.kind}>
			<option value="">All</option>
			<option value="admin">Admin</option>
			<option value="player">Player</option>
			<option value="system">System</option>
		</select>
	</label>
	<label class="search">
		Search
		<input type="search" name="q" value={data.filters.query} placeholder="Message or who" autocomplete="off" />
	</label>
	<label class="check">
		<input type="checkbox" name="problems" value="1" checked={data.filters.problemsOnly} />
		Warnings and errors only
	</label>
	<button type="submit" class="cream-outline">Filter</button>
	{#if filtered}
		<a href="/admin/log">Clear</a>
	{/if}
</form>

{#if data.entries.length === 0}
	<p>{filtered ? 'No Log entries match.' : 'Nothing has been logged yet.'}</p>
{:else}
	<div class="scroll-x">
		<table>
			<thead>
				<tr><th>Time</th><th>Level</th><th>Kind</th><th>Who</th><th>What</th><th>Links</th></tr>
			</thead>
			<tbody>
				{#each data.entries as entry (entry.id)}
					<tr>
						<td class="time">{formatCardRoomTime(entry.at)}</td>
						<td><span class="level {entry.level}">{levelLabels[entry.level]}</span></td>
						<td>{kindLabels[entry.kind]}</td>
						<td class="actor">{entry.actor ?? ''}</td>
						<td class="what">{entry.message}</td>
						<td class="links">
							{#if entry.tournamentId !== null}
								<a href="/admin/tournaments/{entry.tournamentId}">Tournament</a>
							{/if}
							{#if entry.playerId !== null}
								<a href="/admin/players/{entry.playerId}">Player</a>
							{/if}
							{#if entry.relatedPlayerId !== null}
								<a href="/admin/players/{entry.relatedPlayerId}">Other player</a>
							{/if}
						</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
{/if}

{#if data.newerHref || data.olderHref}
	<nav class="pager" aria-label="Log pages">
		{#if data.newerHref}
			<a class="button cream-outline compact" href={data.newerHref}><span aria-hidden="true">←</span> Newer</a>
		{/if}
		{#if data.olderHref}
			<a class="button cream-outline compact older" href={data.olderHref}>Older <span aria-hidden="true">→</span></a>
		{/if}
	</nav>
{/if}

<style>
	.filters {
		display: flex;
		flex-wrap: wrap;
		align-items: end;
		gap: 12px 16px;
		margin-bottom: 24px;
	}

	.filters label {
		display: grid;
		gap: 6px;
		font-size: 16px;
		font-weight: 600;
	}

	.filters .search {
		flex: 0 1 20rem;
	}

	.filters input[type='search'] {
		font-weight: 400;
	}

	.filters .check {
		display: flex;
		align-items: center;
		gap: 10px;
		min-height: var(--touch-input);
		font-weight: 400;
	}

	.filters > a {
		display: flex;
		align-items: center;
		min-height: var(--touch-input);
	}

	table {
		font-size: 16px;
	}

	td {
		vertical-align: top;
	}

	.time,
	.actor {
		white-space: nowrap;
	}

	.what {
		min-width: 16rem;
	}

	/* One link to a line, so the column stays narrow. */
	.links a {
		display: block;
		white-space: nowrap;
	}

	.links a + a {
		margin-top: 4px;
	}

	.level {
		display: inline-block;
		padding: 1px 10px;
		border: 1px solid var(--color-text-label);
		border-radius: 999px;
		color: var(--color-text-label);
		font-size: 14px;
		font-weight: 600;
		white-space: nowrap;
	}

	.level.warning {
		border-color: var(--color-gold);
		color: var(--color-gold);
	}

	.level.error {
		border-color: var(--color-red-hover);
		background: color-mix(in srgb, var(--color-red) 25%, transparent);
		color: var(--color-text);
	}

	.pager {
		display: flex;
		gap: 12px;
		margin-top: 20px;
	}

	.pager a {
		gap: 0.4em;
	}

	.pager .older {
		margin-left: auto;
	}
</style>
