#!/usr/bin/env python3
"""Regression test for the reviewed OneForma catalog and live-matrix classification."""
import json,re
from collections import Counter
from pathlib import Path
from classify_market_projects import classify,ONEFORMA_REVIEWED
from market_segments import segment
ROOT=Path(__file__).resolve().parents[1]
def main():
    expected={"adloc-translation-evaluation":"Extended candidate","ai-translation-improvement-project":"Extended candidate","app-referral-study-japan":"Unresolved","app-store-and-music-search-evaluator":"Core AI Rating","bilingual-translation-quality-rater":"Extended candidate","delivery-text-messages":"Extended candidate","e-commerce-email-data-submission":"Extended candidate","ht-and-mtpe-adaptation-source-target-language":"Extended candidate","human-translator-and-machine-translation-post-editor":"Extended candidate","indoor-3d-home-capture-study":"Extended candidate","kite-multilingual-dubbing-evaluation":"Extended candidate","local-maps-search-evaluator":"Core AI Rating","local-search-quality-evaluator":"Core AI Rating","lusophone-translation-portuguese-brazil-chinese-simplified":"Extended candidate","multilingual-ai-response-evaluator-and-prompt-writer":"Extended candidate","multilingual-audio-caption-annotator":"Extended candidate","music-audio-annotator-india":"Extended candidate","online-data-labeling-and-search-evaluation-tasks":"Extended candidate","online-shopping-emails":"Extended candidate","paragraph-level-translation-quality-rater":"Extended candidate","pegasus-search-evaluator-taiwan":"Core AI Rating","physician-clinical-reasoning-reviewer-ehr-cases":"Extended candidate","project-sesame":"Extended candidate","pronunciation-assessment-annotator-tamil":"Extended candidate","remote-linguist-ai-safety-review-and-post-editing":"Extended candidate","salami-interpretation-translation-project":"Extended candidate","search-relevance-annotator":"Extended candidate","text-to-speech-audio-rating":"Extended candidate","uzbek-audio-quality-evaluator-project-echo":"Extended candidate"}
    assert set(expected)==set(ONEFORMA_REVIEWED)
    for slug,s in expected.items():
        f=classify({"vendor":"OneForma","source_id":slug,"title":"catalog title may change"})
        assert segment(f)==s,(slug,f,s)
    assert Counter(expected.values())=={"Core AI Rating":4,"Extended candidate":24,"Unresolved":1}
    js=(ROOT/"web/job-matrix-v4.js").read_text()
    m=re.search(r"var oneFormaReviewed=(\{[^\n]+\});",js)
    assert m and json.loads(m.group(1))==ONEFORMA_REVIEWED,"UI/backend mapping mismatch"
    assert classify({"vendor":"OneForma","title":"Eris Search Relevance Evaluator"})=="Search Quality Rating"
    assert classify({"vendor":"TELUS Digital","title":"Online Data Analyst"})=="Maps & Local"
    assert classify({"vendor":"OneForma","title":"unidentified title"})=="Other / Unclassified"
    print("PASS: 29 reviewed projects; 4 core, 24 extended, 1 research outside/uncertain; JS/backend mapping parity")
if __name__=="__main__":main()
