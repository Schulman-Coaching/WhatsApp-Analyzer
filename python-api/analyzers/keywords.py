"""
Keyword Extraction using TF-IDF
Extracts important keywords, bigrams, and trigrams from messages
"""

from sklearn.feature_extraction.text import TfidfVectorizer, CountVectorizer
from collections import defaultdict
from typing import List, Dict, Any
import re
import logging

logger = logging.getLogger(__name__)

# Stopwords for keyword extraction
STOPWORDS = {
    'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for',
    'of', 'with', 'by', 'from', 'up', 'about', 'into', 'through', 'during',
    'is', 'are', 'was', 'were', 'be', 'been', 'being', 'have', 'has', 'had',
    'do', 'does', 'did', 'will', 'would', 'could', 'should', 'may', 'might',
    'must', 'shall', 'can', 'this', 'that', 'these', 'those', 'i', 'you',
    'he', 'she', 'it', 'we', 'they', 'what', 'which', 'who', 'when', 'where',
    'why', 'how', 'all', 'each', 'every', 'both', 'few', 'more', 'most',
    'other', 'some', 'such', 'no', 'nor', 'not', 'only', 'own', 'same',
    'so', 'than', 'too', 'very', 'just', 'also', 'now', 'here', 'there',
    'ok', 'okay', 'yes', 'yeah', 'no', 'nope', 'hi', 'hello', 'hey', 'bye',
    'thanks', 'thank', 'please', 'sorry', 'good', 'great', 'nice', 'lol',
    'haha', 'hahaha', 'lmao', 'omg', 'wow', 'like', 'really', 'think',
    'know', 'want', 'need', 'got', 'get', 'going', 'go', 'come', 'see',
    'make', 'take', 'let', 'sure', 'right', 'well', 'thing', 'things',
    'one', 'two', 'three', 'today', 'tomorrow', 'yesterday', 'time', 'day',
    'week', 'month', 'year', 'media', 'omitted', 'image', 'video', 'audio',
    'sticker', 'deleted', 'message', 'https', 'http', 'www', 'com',
    'dont', "don't", 'didnt', "didn't", 'cant', "can't", 'wont', "won't",
    'im', "i'm", 'ive', "i've", 'ill', "i'll", 'youre', "you're",
    'theyre', "they're", 'thats', "that's", 'its', "it's", 'whats', "what's"
}

def clean_text(text: str) -> str:
    """Clean text for keyword extraction."""
    # Convert to lowercase
    text = text.lower()

    # Remove URLs
    text = re.sub(r'http\S+|www\.\S+', '', text)

    # Remove mentions
    text = re.sub(r'@\w+', '', text)

    # Remove special characters but keep spaces
    text = re.sub(r'[^\w\s]', ' ', text)

    # Remove extra whitespace
    text = ' '.join(text.split())

    return text

def extract(messages: List[Dict[str, Any]], top_n: int = 30) -> Dict[str, Any]:
    """
    Extract keywords, bigrams, and trigrams from messages.

    Args:
        messages: List of message dicts
        top_n: Number of top keywords to return

    Returns:
        Dict with keywords, by_member, bigrams, trigrams
    """
    if not messages:
        return _empty_result()

    # Prepare documents
    all_docs = []
    member_docs = defaultdict(list)

    for msg in messages:
        content = msg.get('content', '')
        sender = msg.get('sender', 'Unknown')

        # Skip media and very short messages
        if len(content) < 5 or '<Media omitted>' in content:
            continue

        cleaned = clean_text(content)
        if len(cleaned) >= 5:
            all_docs.append(cleaned)
            member_docs[sender].append(cleaned)

    if len(all_docs) < 5:
        return _empty_result()

    try:
        # TF-IDF for single keywords
        tfidf_vectorizer = TfidfVectorizer(
            max_features=500,
            stop_words=list(STOPWORDS),
            min_df=2,
            max_df=0.8,
            ngram_range=(1, 1)
        )

        tfidf_matrix = tfidf_vectorizer.fit_transform(all_docs)
        feature_names = tfidf_vectorizer.get_feature_names_out()

        # Get top keywords by average TF-IDF score
        avg_scores = tfidf_matrix.mean(axis=0).A1
        keyword_scores = list(zip(feature_names, avg_scores))
        keyword_scores.sort(key=lambda x: x[1], reverse=True)

        keywords = [
            {'word': word, 'score': round(float(score), 4)}
            for word, score in keyword_scores[:top_n]
            if len(word) > 2
        ]

        # Extract bigrams
        bigram_vectorizer = CountVectorizer(
            ngram_range=(2, 2),
            stop_words=list(STOPWORDS),
            min_df=2,
            max_df=0.8
        )

        try:
            bigram_matrix = bigram_vectorizer.fit_transform(all_docs)
            bigram_names = bigram_vectorizer.get_feature_names_out()
            bigram_counts = bigram_matrix.sum(axis=0).A1

            bigram_scores = list(zip(bigram_names, bigram_counts))
            bigram_scores.sort(key=lambda x: x[1], reverse=True)

            bigrams = [
                {'phrase': phrase, 'count': int(count)}
                for phrase, count in bigram_scores[:20]
            ]
        except Exception:
            bigrams = []

        # Extract trigrams
        trigram_vectorizer = CountVectorizer(
            ngram_range=(3, 3),
            stop_words=list(STOPWORDS),
            min_df=2,
            max_df=0.8
        )

        try:
            trigram_matrix = trigram_vectorizer.fit_transform(all_docs)
            trigram_names = trigram_vectorizer.get_feature_names_out()
            trigram_counts = trigram_matrix.sum(axis=0).A1

            trigram_scores = list(zip(trigram_names, trigram_counts))
            trigram_scores.sort(key=lambda x: x[1], reverse=True)

            trigrams = [
                {'phrase': phrase, 'count': int(count)}
                for phrase, count in trigram_scores[:15]
            ]
        except Exception:
            trigrams = []

        # Extract keywords per member
        by_member = {}
        for sender, docs in member_docs.items():
            if len(docs) < 3:
                continue

            try:
                member_vectorizer = TfidfVectorizer(
                    max_features=100,
                    stop_words=list(STOPWORDS),
                    min_df=1,
                    max_df=0.9
                )

                member_matrix = member_vectorizer.fit_transform(docs)
                member_features = member_vectorizer.get_feature_names_out()
                member_scores = member_matrix.mean(axis=0).A1

                member_keyword_scores = list(zip(member_features, member_scores))
                member_keyword_scores.sort(key=lambda x: x[1], reverse=True)

                by_member[sender] = [
                    {'word': word, 'score': round(float(score), 4)}
                    for word, score in member_keyword_scores[:10]
                    if len(word) > 2
                ]
            except Exception:
                continue

        return {
            'keywords': keywords,
            'by_member': by_member,
            'bigrams': bigrams,
            'trigrams': trigrams
        }

    except Exception as e:
        logger.error(f"Keyword extraction error: {str(e)}")
        return _empty_result()

def _empty_result() -> Dict[str, Any]:
    """Return empty result structure."""
    return {
        'keywords': [],
        'by_member': {},
        'bigrams': [],
        'trigrams': []
    }
