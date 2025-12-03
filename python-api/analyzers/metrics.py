"""
Activity Metrics Calculation
Response times, activity patterns, member relationships
"""

from collections import defaultdict
from datetime import datetime, timedelta
from typing import List, Dict, Any, Tuple
import logging

logger = logging.getLogger(__name__)

def parse_timestamp(timestamp: str) -> datetime:
    """Parse various timestamp formats."""
    if not timestamp:
        return None

    # Handle ISO format
    if 'T' in timestamp:
        try:
            return datetime.fromisoformat(timestamp.replace('Z', '+00:00'))
        except Exception:
            pass

    # Handle WhatsApp formats
    formats = [
        '%m/%d/%Y, %I:%M %p',
        '%m/%d/%Y, %H:%M',
        '%d/%m/%Y, %I:%M %p',
        '%d/%m/%Y, %H:%M',
        '%m/%d/%y, %I:%M %p',
        '%m/%d/%y, %H:%M',
        '%d/%m/%y, %I:%M %p',
        '%d/%m/%y, %H:%M',
        '%Y-%m-%d %H:%M:%S',
        '%Y-%m-%d %H:%M',
    ]

    for fmt in formats:
        try:
            return datetime.strptime(timestamp, fmt)
        except ValueError:
            continue

    return None

def calculate(messages: List[Dict[str, Any]]) -> Dict[str, Any]:
    """
    Calculate activity metrics from messages.

    Args:
        messages: List of message dicts with 'sender', 'content', 'timestamp'

    Returns:
        Dict with response_times, activity patterns, relationships
    """
    if not messages:
        return _empty_result()

    # Parse and sort messages by timestamp
    parsed_messages = []
    for msg in messages:
        content = msg.get('content', '')
        if '<Media omitted>' in content:
            continue

        ts = parse_timestamp(msg.get('timestamp', ''))
        if ts:
            parsed_messages.append({
                'sender': msg.get('sender', 'Unknown'),
                'content': content,
                'timestamp': ts
            })

    if not parsed_messages:
        return _empty_result()

    parsed_messages.sort(key=lambda x: x['timestamp'])

    # Calculate response times
    response_times = _calculate_response_times(parsed_messages)

    # Calculate activity by hour
    activity_by_hour = defaultdict(int)
    for msg in parsed_messages:
        hour = msg['timestamp'].hour
        activity_by_hour[hour] += 1

    # Calculate activity by day of week
    activity_by_day = defaultdict(int)
    for msg in parsed_messages:
        day = msg['timestamp'].weekday()
        activity_by_day[day] += 1

    # Find peak hours and days
    peak_hours = sorted(activity_by_hour.items(), key=lambda x: x[1], reverse=True)[:3]
    peak_days = sorted(activity_by_day.items(), key=lambda x: x[1], reverse=True)[:3]

    # Build member relationships
    relationships = _build_relationships(parsed_messages)

    # Identify conversation threads
    threads = _identify_threads(parsed_messages)

    # Day names for display
    day_names = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

    return {
        'response_times': response_times,
        'activity_by_hour': dict(activity_by_hour),
        'activity_by_day': {day_names[d]: c for d, c in activity_by_day.items()},
        'peak_hours': [h for h, _ in peak_hours],
        'peak_days': [day_names[d] for d, _ in peak_days],
        'member_relationships': relationships,
        'conversation_threads': threads[:20]  # Top 20 threads
    }

def _calculate_response_times(messages: List[Dict]) -> Dict[str, Any]:
    """Calculate average response times between members."""
    if len(messages) < 2:
        return {'average_minutes': 0, 'by_member': {}, 'fastest_responder': None}

    member_response_times = defaultdict(list)
    total_response_times = []

    prev_msg = messages[0]
    for msg in messages[1:]:
        # Only count responses within 24 hours
        time_diff = (msg['timestamp'] - prev_msg['timestamp']).total_seconds()

        if 0 < time_diff < 86400:  # Within 24 hours
            # If different sender, it's a response
            if msg['sender'] != prev_msg['sender']:
                response_minutes = time_diff / 60
                member_response_times[msg['sender']].append(response_minutes)
                total_response_times.append(response_minutes)

        prev_msg = msg

    # Calculate averages
    avg_response = sum(total_response_times) / len(total_response_times) if total_response_times else 0

    by_member = {}
    for sender, times in member_response_times.items():
        if times:
            avg = sum(times) / len(times)
            by_member[sender] = {
                'average_minutes': round(avg, 2),
                'response_count': len(times),
                'fastest_minutes': round(min(times), 2),
                'slowest_minutes': round(max(times), 2)
            }

    # Find fastest responder
    fastest_responder = None
    if by_member:
        fastest_responder = min(
            by_member.items(),
            key=lambda x: x[1]['average_minutes']
        )[0]

    return {
        'average_minutes': round(avg_response, 2),
        'by_member': by_member,
        'fastest_responder': fastest_responder,
        'total_responses_measured': len(total_response_times)
    }

def _build_relationships(messages: List[Dict]) -> Dict[str, Any]:
    """Build a graph of member relationships based on reply patterns."""
    # Track who replies to whom
    reply_counts = defaultdict(lambda: defaultdict(int))
    interaction_counts = defaultdict(int)

    prev_sender = None
    for msg in messages:
        sender = msg['sender']
        interaction_counts[sender] += 1

        if prev_sender and prev_sender != sender:
            # This is a reply
            reply_counts[sender][prev_sender] += 1

        prev_sender = sender

    # Build nodes (members)
    nodes = []
    for sender, count in sorted(interaction_counts.items(), key=lambda x: x[1], reverse=True):
        nodes.append({
            'id': sender,
            'name': sender,
            'message_count': count
        })

    # Build edges (relationships)
    edges = []
    for sender, targets in reply_counts.items():
        for target, count in targets.items():
            if count >= 2:  # Only include significant relationships
                edges.append({
                    'from': sender,
                    'to': target,
                    'count': count,
                    'label': f'{count} replies'
                })

    # Find key relationships
    key_relationships = sorted(edges, key=lambda x: x['count'], reverse=True)[:10]

    return {
        'nodes': nodes,
        'edges': edges,
        'key_relationships': key_relationships,
        'total_interactions': sum(interaction_counts.values())
    }

def _identify_threads(messages: List[Dict], gap_minutes: int = 60) -> List[Dict]:
    """Identify conversation threads based on time gaps."""
    if not messages:
        return []

    threads = []
    current_thread = {
        'start': messages[0]['timestamp'],
        'messages': [messages[0]],
        'participants': {messages[0]['sender']}
    }

    for msg in messages[1:]:
        time_diff = (msg['timestamp'] - current_thread['messages'][-1]['timestamp']).total_seconds()

        if time_diff > gap_minutes * 60:
            # New thread
            if len(current_thread['messages']) >= 3:
                threads.append(_finalize_thread(current_thread))

            current_thread = {
                'start': msg['timestamp'],
                'messages': [msg],
                'participants': {msg['sender']}
            }
        else:
            current_thread['messages'].append(msg)
            current_thread['participants'].add(msg['sender'])

    # Don't forget the last thread
    if len(current_thread['messages']) >= 3:
        threads.append(_finalize_thread(current_thread))

    # Sort by message count
    threads.sort(key=lambda x: x['message_count'], reverse=True)

    return threads

def _finalize_thread(thread: Dict) -> Dict:
    """Finalize a thread with summary stats."""
    messages = thread['messages']
    duration = (messages[-1]['timestamp'] - messages[0]['timestamp']).total_seconds() / 60

    return {
        'start_time': thread['start'].isoformat(),
        'end_time': messages[-1]['timestamp'].isoformat(),
        'duration_minutes': round(duration, 2),
        'message_count': len(messages),
        'participants': list(thread['participants']),
        'participant_count': len(thread['participants']),
        'preview': messages[0]['content'][:100]
    }

def _empty_result() -> Dict[str, Any]:
    """Return empty result structure."""
    return {
        'response_times': {
            'average_minutes': 0,
            'by_member': {},
            'fastest_responder': None,
            'total_responses_measured': 0
        },
        'activity_by_hour': {},
        'activity_by_day': {},
        'peak_hours': [],
        'peak_days': [],
        'member_relationships': {
            'nodes': [],
            'edges': [],
            'key_relationships': [],
            'total_interactions': 0
        },
        'conversation_threads': []
    }
