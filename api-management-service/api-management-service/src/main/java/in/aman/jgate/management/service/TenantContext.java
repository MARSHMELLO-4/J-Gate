package in.aman.jgate.management.service;

import in.aman.jgate.management.Exception.ApiException;
import in.aman.jgate.management.Repsitory.OrganizationRepository;
import in.aman.jgate.management.entity.Organization;
import in.aman.jgate.management.entity.OrganizationStatus;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.stereotype.Component;

@Component
public class TenantContext {

    private final OrganizationRepository organizationRepository;

    public TenantContext(OrganizationRepository organizationRepository){
        this.organizationRepository = organizationRepository;
    }

    public Organization getOrganization(){
        Authentication authentication = SecurityContextHolder
                .getContext()
                .getAuthentication();

        if(!(authentication instanceof JwtAuthenticationToken)){
            throw new ApiException(HttpStatus.FORBIDDEN, "Tenant Identity is missing");
        }

        Long organizationId = ((JwtAuthenticationToken) authentication).getToken()
                .getClaim("organizationId"); //accessing the  claim of the authentication object

        if(organizationId == null){
            throw new ApiException(HttpStatus.FORBIDDEN, "Tenant Identity is missing");
        }

        Organization organization = organizationRepository.findById(organizationId)
                .orElseThrow(() -> new ApiException(HttpStatus.FORBIDDEN
                        , "Organization does not exist"));

        if(organization.getStatus() != OrganizationStatus.ACTIVE){
            throw new ApiException(
                    HttpStatus.FORBIDDEN,
                    "The Organization is not active"
            );
        }

        return organization;
    }

}
