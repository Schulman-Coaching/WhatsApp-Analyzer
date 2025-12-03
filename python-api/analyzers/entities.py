"""
Named Entity Recognition using spaCy
Extracts people, organizations, locations, etc. from messages
"""

import spacy
from collections import defaultdict
from typing import List, Dict, Any
import logging

logger = logging.getLogger(__name__)

# Load spaCy model (small English model for speed)
try:
    nlp = spacy.load("en_core_web_sm")
except OSError:
    logger.warning("spaCy model not found. Run: python -m spacy download en_core_web_sm")
    nlp = None

# Entity type labels for display
ENTITY_LABELS = {
    'PERSON': 'People',
    'ORG': 'Organizations',
    'GPE': 'Places',
    'LOC': 'Locations',
    'DATE': 'Dates',
    'TIME': 'Times',
    'MONEY': 'Money',
    'PRODUCT': 'Products',
    'EVENT': 'Events',
    'WORK_OF_ART': 'Works of Art',
    'NORP': 'Groups',
    'FAC': 'Facilities'
}

def extract(messages: List[Dict[str, Any]]) -> Dict[str, Any]:
    """
    Extract named entities from messages.

    Args:
        messages: List of message dicts

    Returns:
        Dict with entities, by_type, by_member
    """
    if not nlp:
        return _empty_result()

    if not messages:
        return _empty_result()

    all_entities = []
    entities_by_type = defaultdict(set)
    entities_by_member = defaultdict(list)
    entity_counts = defaultdict(int)

    for msg in messages:
        content = msg.get('content', '')
        sender = msg.get('sender', 'Unknown')

        # Skip media and very short messages
        if len(content) < 10 or '<Media omitted>' in content:
            continue

        try:
            # Process with spaCy
            doc = nlp(content)

            member_entities = []
            for ent in doc.ents:
                # Skip very short entities
                if len(ent.text.strip()) < 2:
                    continue

                entity_text = ent.text.strip()
                entity_type = ent.label_

                # Track counts
                entity_counts[(entity_text, entity_type)] += 1

                # Add to type groups
                entities_by_type[entity_type].add(entity_text)

                # Add to member entities
                member_entities.append({
                    'text': entity_text,
                    'type': entity_type,
                    'label': ENTITY_LABELS.get(entity_type, entity_type)
                })

            if member_entities:
                entities_by_member[sender].extend(member_entities)

        except Exception as e:
            logger.debug(f"Entity extraction error for message: {str(e)}")
            continue

    # Build sorted entities list with counts
    for (text, etype), count in sorted(entity_counts.items(), key=lambda x: x[1], reverse=True):
        all_entities.append({
            'text': text,
            'type': etype,
            'label': ENTITY_LABELS.get(etype, etype),
            'count': count
        })

    # Convert sets to sorted lists
    by_type = {
        ENTITY_LABELS.get(etype, etype): sorted(list(entities))
        for etype, entities in entities_by_type.items()
        if entities
    }

    # Deduplicate member entities
    by_member = {}
    for sender, entities in entities_by_member.items():
        seen = set()
        unique_entities = []
        for ent in entities:
            key = (ent['text'], ent['type'])
            if key not in seen:
                seen.add(key)
                unique_entities.append(ent)
        by_member[sender] = unique_entities[:20]  # Limit per member

    return {
        'entities': all_entities[:100],  # Top 100 entities
        'by_type': by_type,
        'by_member': by_member
    }

def _empty_result() -> Dict[str, Any]:
    """Return empty result structure."""
    return {
        'entities': [],
        'by_type': {},
        'by_member': {}
    }
