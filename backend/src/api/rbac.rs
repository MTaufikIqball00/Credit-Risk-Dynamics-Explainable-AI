use axum::http::{HeaderMap, StatusCode};
use serde_json::json;

/// Enforces controlled research governance via the `X-Research-Role` header.
/// Production deployments must replace this header check with cryptographic OIDC/JWT validation.
pub fn require_role(
    headers: &HeaderMap,
    allowed_roles: &[&str],
    action_description: &str,
) -> Result<String, (StatusCode, String)> {
    let provided = headers
        .get("x-research-role")
        .and_then(|v| v.to_str().ok())
        .map(str::trim)
        .filter(|s| !s.is_empty());

    let Some(role) = provided else {
        return Err((
            StatusCode::FORBIDDEN,
            json!({
                "error": "RBAC_FORBIDDEN",
                "message": format!(
                    "Missing X-Research-Role header. Action '{}' requires role: {}",
                    action_description,
                    allowed_roles.join(" | ")
                ),
                "required_roles": allowed_roles,
                "provided_role": null
            })
            .to_string(),
        ));
    };

    let authorized = allowed_roles
        .iter()
        .any(|allowed| allowed.eq_ignore_ascii_case(role));

    if !authorized {
        return Err((
            StatusCode::FORBIDDEN,
            json!({
                "error": "RBAC_FORBIDDEN",
                "message": format!(
                    "Role '{}' is not authorized to {}. Required role: {}",
                    role,
                    action_description,
                    allowed_roles.join(" | ")
                ),
                "required_roles": allowed_roles,
                "provided_role": role
            })
            .to_string(),
        ));
    }

    Ok(role.to_string())
}
