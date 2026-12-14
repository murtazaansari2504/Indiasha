from typing import Dict, Any


def predict_dropout_risk(child: Dict[str, Any]) -> Dict[str, Any]:
    missed_doses = int(child.get("previous_missed_doses", 0))
    late_doses = int(child.get("previous_late_doses", 0))
    distance_km = float(child.get("nearest_hospital_distance", child.get("facility_distance_km", 2.0)))
    edu_years = int(child.get("mother_education_years", 10))
    anc_val = str(child.get("anc_4_plus", child.get("anc_4plus", "Yes"))).lower()
    birth_loc = str(child.get("birth_location", "Hospital")).lower()
    area_type = str(child.get("area_type", child.get("rural_urban", "Urban"))).lower()

    score = 0.85
    penalties = 0.0
    factors = []

    if missed_doses > 0:
        penalties += min(missed_doses * 0.25, 0.45)
        factors.append({"factor": f"{missed_doses} previously missed dose(s)", "direction": "increases risk"})

    if late_doses > 0:
        penalties += min(late_doses * 0.12, 0.24)
        factors.append({"factor": f"{late_doses} previously late dose(s)", "direction": "increases risk"})

    if distance_km > 7.0:
        penalties += 0.15
        factors.append({"factor": "Long distance to nearest hospital", "direction": "increases risk"})

    if anc_val in ["no", "0", "false"]:
        penalties += 0.10
        factors.append({"factor": "Fewer than 4 ANC visits", "direction": "increases risk"})

    if "home" in birth_loc:
        penalties += 0.10
        factors.append({"factor": "Home birth", "direction": "increases risk"})

    if area_type in ["rural", "remote"]:
        penalties += 0.08
        factors.append({"factor": "Rural area", "direction": "increases risk"})

    if edu_years < 8:
        penalties += 0.08
        factors.append({"factor": "Lower maternal education", "direction": "increases risk"})

    adherence_prob = max(0.05, min(0.98, score - penalties))
    dropout_prob = round(1.0 - adherence_prob, 4)

    if dropout_prob >= 0.50:
        risk_level = "High"
    elif dropout_prob >= 0.25:
        risk_level = "Medium"
    else:
        risk_level = "Low"

    return {
        "dropout_probability": dropout_prob,
        "probability_percent": round(adherence_prob * 100, 2),
        "risk_level": risk_level,
        "model_version": "v2.0-inhouse",
        "top_factors": factors[:4] if factors else [{"factor": "Regular immunization adherence", "direction": "lowers risk"}],
    }


def run_prediction(child_data: Dict[str, Any]) -> Dict[str, Any]:
    res = predict_dropout_risk(child_data)
    will_take = 1 if res["risk_level"] != "High" else 0
    return {
        "will_take_vaccine": will_take,
        "probability_percent": res["probability_percent"],
        "threshold_percent": 50.0,
        "status": "Will Take Vaccine" if will_take == 1 else "High Risk of Missing Dose",
        "risk_level": res["risk_level"].upper(),
        "dropout_probability": res["dropout_probability"],
        "top_factors": res["top_factors"],
    }